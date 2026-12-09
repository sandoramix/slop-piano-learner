'use strict';
// ====================================================================
// fingering. Uses fingering marks from MusicXML if present, else a
// cost-based search (dynamic programming) per hand.
// Left hand is mirrored (pitch negated) so "higher" always means toward finger 5.
// ====================================================================
const STRETCH = [0, 4, 6, 9, 11];                 // comfy semitone span by finger distance
const MAXREACH = [0, 6, 9, 11, 14];               // absolute max span by finger distance (1-5 = octave+2)
const handOf = (tr, n) => tr.hand === 'split' ? (n.m0 < 60 ? 'L' : 'R') : tr.hand;
function noteCost(midi, f) {
  if (IS_BLACK[midi % 12]) return f === 1 ? 2.5 : f === 5 ? 1.2 : 0;
  return (f === 4 || f === 5) ? 0.3 : 0;
}
function pairCost(dE, k) {
  let c = Math.abs(dE - 1.8 * k) * 0.35;
  if (dE > STRETCH[k]) c += (dE - STRETCH[k]) * 2;
  return c;
}
// after a big jump the hand re-lands: prefer thumb or pinky on either end of the jump
const leapCost = (f0, f1) => 4 + (f0 === 1 || f0 === 5 ? 0 : 0.8) + (f1 === 1 || f1 === 5 ? 0 : 0.8);
function tc(e0, f0, e1, f1) {                      // cost of moving (pitch,finger) -> (pitch,finger)
  const d = e1 - e0, ad = Math.abs(d);
  if (d === 0) return f0 === f1 ? 0 : 1 + Math.abs(f1 - f0);   // repeated note: keep the finger
  if (f0 === f1) return ad <= 2 ? 2.5 : ad >= 8 ? leapCost(f0, f1) : 7;   // slide to a neighbour: mildly bad; big jump: fine
  const k = Math.abs(f1 - f0);
  if (d > 0 ? f1 > f0 : f1 < f0) {                 // natural direction, no crossing
    let c = Math.abs(ad - 1.8 * k) * 0.35;
    if (ad > STRETCH[k]) c += (ad - STRETCH[k]) * 1.5;
    return ad >= 8 ? Math.min(c, leapCost(f0, f1)) : c;   // big leap = hand repositions
  }
  const under = d > 0 && f1 === 1 && f0 >= 2 && f0 <= 4;   // thumb under
  const over = d < 0 && f0 === 1 && f1 >= 2 && f1 <= 4;    // finger over thumb
  if (under || over) {
    let c = 2 + (ad > 4 ? (ad - 4) * 1.2 : 0);
    const o = under ? f0 : f1;
    if (o === 2) c += 1.5; else if (o === 4) c += 0.5;
    return c;
  }
  return ad >= 8 ? leapCost(f0, f1) : 25;
}
const HOLD_EPS = 0.08;                          // still sounding this long after a later onset = "held"
// Group notes by onset. Each group also lists earlier notes (same hand) that are still sounding:
// a held finger stays down, so it occupies that finger and limits what the hand can reach.
function onsetLayers(notes) {
  const groups = []; let cur = null;
  notes.forEach(n => {
    if (cur && n.t - cur.t0 <= GROUP) cur.nw.push(n);
    else { cur = { t0: n.t, nw: [n], held: [] }; groups.push(cur); }
  });
  let sounding = [];
  groups.forEach(g => {
    const fresh = new Set(g.nw.map(n => n.m0));
    g.held = sounding.filter(n => n.t + n.d > g.t0 + HOLD_EPS && !fresh.has(n.m0));
    sounding = g.held.concat(g.nw);
  });
  return groups;
}
function fingerOptions(g, H) {
  const map = new Map();
  g.held.concat(g.nw).forEach(n => { if (!map.has(n.m0)) map.set(n.m0, []); map.get(n.m0).push(n); });
  const ps = [...map.keys()].sort((a, b) => (H === 'R' ? a - b : b - a));
  const n = ps.length; if (n > 5) return null;          // more than 5 fingers needed: not playable by one hand
  const e = ps.map(m => H === 'R' ? m : -m);
  const fresh = new Set(g.nw.map(x => x.m0));
  const newMask = ps.map(m => fresh.has(m));
  const newIdx = []; newMask.forEach((b, i) => { if (b) newIdx.push(i); });
  const fixed = ps.map((m, i) => newMask[i] ? ((map.get(m).find(x => x.fing) || {}).fing || 0) : 0);
  const combos = [];
  const rec = (i, last, cur) => {
    if (i === n) { combos.push(cur.slice()); return; }
    for (let f = last + 1; f <= 5 - (n - 1 - i); f++) { cur.push(f); rec(i + 1, f, cur); cur.pop(); }
  };
  rec(0, 0, []);
  // hard physical limit: each finger pair can only reach so many semitones
  let use = combos.filter(c => c.every((f, i) => i === 0 || e[i] - e[i - 1] <= MAXREACH[f - c[i - 1]]));
  const fx = use.filter(c => c.every((f, i) => !fixed[i] || fixed[i] === f));
  if (fx.length) use = fx;
  if (!use.length) return null;
  const states = use.map(c => {
    let cost = 0, pc = 0;
    for (let i = 0; i < n; i++) cost += noteCost(ps[i], c[i]);
    for (let i = 0; i < n - 1; i++) pc += pairCost(e[i + 1] - e[i], c[i + 1] - c[i]);
    cost += 3 * pc;                                // chord shape matters more than movement between chords
    // a real chord uses the hand's full spread: outer notes on the outer fingers (triad = 1-3-5)
    if (n >= 3 || e[n - 1] - e[0] >= 7) cost += 0.8 * (c[0] - 1) + 0.8 * (5 - c[n - 1]);
    return { fingers: c, cost };
  });
  return { states, ps, e, map, newMask, newIdx, idx: new Map(ps.map((m, i) => [m, i])) };
}
function fingerTrans(Lp, p, Lc, s) {
  let cons = 0;                                    // a held note must keep the same finger
  Lc.ps.forEach((m, k) => {
    if (Lc.newMask[k]) return;
    const kk = Lp.idx.get(m);
    if (kk !== undefined && p.fingers[kk] !== s.fingers[k]) cons += 1000;
  });
  const a0 = Lp.newIdx[0], a1 = Lp.newIdx[Lp.newIdx.length - 1], b0 = Lc.newIdx[0], b1 = Lc.newIdx[Lc.newIdx.length - 1];
  return cons + (tc(Lp.e[a0], p.fingers[a0], Lc.e[b0], s.fingers[b0]) + tc(Lp.e[a1], p.fingers[a1], Lc.e[b1], s.fingers[b1])) / 2;
}
function fingerHand(H, notes) {
  let L = [];
  const flush = () => {
    if (!L.length) return;
    L[0].states.forEach(s => { s.best = s.cost; s.back = -1; });
    for (let i = 1; i < L.length; i++) L[i].states.forEach(s => {
      let bb = Infinity, bi = 0;
      L[i - 1].states.forEach((p, pi) => { const c = p.best + fingerTrans(L[i - 1], p, L[i], s); if (c < bb) { bb = c; bi = pi; } });
      s.best = bb + s.cost; s.back = bi;
    });
    const last = L[L.length - 1].states; let bi = 0;
    last.forEach((s, j) => { if (s.best < last[bi].best) bi = j; });
    for (let i = L.length - 1; i >= 0; i--) {
      const Ly = L[i], s = Ly.states[bi];
      Ly.ps.forEach((m, k) => { if (Ly.newMask[k]) Ly.map.get(m).forEach(n => { n.f = s.fingers[k]; }); });
      bi = s.back;
    }
    L = [];
  };
  onsetLayers(notes).forEach(g => { const o = fingerOptions(g, H); if (!o) flush(); else L.push(o); });
  flush();
}

// Single-track piano files: decide, chord by chord, which notes go to which hand.
// Lower notes -> left, upper -> right (a split point over everything currently sounding, held notes
// included). A hand can't hold >5 notes or span much more than an octave, so those splits are heavily
// penalised, and a held note must stay in the same hand. Viterbi over split points, preferring small
// hand movement and the usual registers.
function assignHands(notes) {
  const layers = onsetLayers(notes).map(g => {
    const map = new Map();
    g.held.concat(g.nw).forEach(n => { if (!map.has(n.m0)) map.set(n.m0, []); map.get(n.m0).push(n); });
    const ps = [...map.keys()].sort((a, b) => a - b);
    return { map, ps, rank: new Map(ps.map((m, i) => [m, i])), heldP: [...new Set(g.held.map(n => n.m0))], newP: new Set(g.nw.map(n => n.m0)) };
  });
  const ev = p => p.length ? { c: (p[0] + p[p.length - 1]) / 2, span: p[p.length - 1] - p[0] } : null;
  const own = (p, h) => {
    if (!h) return 0;
    let c = 0;
    if (p.length > 5) c += 40 * (p.length - 5);
    if (h.span > 14) c += 40 + (h.span - 14) * 5; else if (h.span > 9) c += (h.span - 9) * 1.2;
    return c;
  };
  let prev = [{ cL: 48, cR: 72, cost: 0, back: 0, s: 0 }], prevLy = null;
  const hist = [];
  layers.forEach(Ly => {
    const ps = Ly.ps, states = [];
    for (let s = 0; s <= ps.length; s++) {
      const Lp = ps.slice(0, s), Rp = ps.slice(s), L = ev(Lp), R = ev(Rp);
      let nl = 0, nr = 0;                            // a chord struck together is normally one hand's job
      ps.forEach((m, i) => { if (Ly.newP.has(m)) { if (i < s) nl++; else nr++; } });
      const base = own(Lp, L) + own(Rp, R) + (nl && nr ? 2 : 0) + (L ? 0.03 * Math.max(0, L.c - 60) : 0) + (R ? 0.03 * Math.max(0, 60 - R.c) : 0);
      let best = Infinity, bi = 0, cL = 0, cR = 0;
      prev.forEach((p, pi) => {
        let c = p.cost + (L ? 0.15 * Math.min(24, Math.abs(L.c - p.cL)) : 0) + (R ? 0.15 * Math.min(24, Math.abs(R.c - p.cR)) : 0);
        if (prevLy) Ly.heldP.forEach(m => {          // a held note can't change hands
          const rp = prevLy.rank.get(m);
          if (rp !== undefined && (rp < p.s) !== (Ly.rank.get(m) < s)) c += 60;
        });
        if (c < best) { best = c; bi = pi; cL = L ? L.c : p.cL; cR = R ? R.c : p.cR; }
      });
      states.push({ s, cost: best + base, cL, cR, back: bi });
    }
    hist.push(states); prev = states; prevLy = Ly;
  });
  let bi = 0; prev.forEach((st, i) => { if (st.cost < prev[bi].cost) bi = i; });
  for (let i = layers.length - 1; i >= 0; i--) {
    const st = hist[i][bi], { map, ps } = layers[i];
    ps.forEach((m, k) => map.get(m).forEach(n => { n.hand = k < st.s ? 'L' : 'R'; }));
    bi = st.back;
  }
}
function fingerAll(sc) {
  sc._sheet = null;
  sc.notes.forEach(n => { n.f = 0; n.hand = ''; });
  const split = [];
  sc.notes.forEach(n => { const h = sc.tracks[n.tr].hand; if (h === 'split') split.push(n); else n.hand = h; });
  assignHands(split);
  for (const H of ['R', 'L']) fingerHand(H, sc.notes.filter(n => n.hand === H));
}

// two-hand diagram that lights the finger(s) to use
function buildHands() {
  const hs = { 1: 34, 2: 50, 3: 56, 4: 50, 5: 38 };
  const svg = H => {
    const order = H === 'R' ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1];
    let s = '<svg viewBox="0 0 150 96" width="150" height="96"><rect x="6" y="56" width="138" height="34" rx="14" fill="#232a3b"/>';
    order.forEach((f, i) => {
      const x = 9 + i * 27, h = hs[f], y = (f === 1 ? 72 : 62) - h;
      s += `<rect class="fg" id="f${H}${f}" x="${x}" y="${y}" width="23" height="${h}" rx="10" fill="#2a3144" stroke="#3a4560"/>` +
           `<text class="ft" id="t${H}${f}" x="${x + 11.5}" y="${y + 17}" text-anchor="middle" font-size="14" font-weight="700" fill="#8a92a8">${f}</text>`;
    });
    return s + `<text x="75" y="84" text-anchor="middle" font-size="11" fill="#56607a">${H === 'R' ? 'RIGHT' : 'LEFT'} HAND</text></svg>`;
  };
  $('handL').innerHTML = svg('L'); $('handR').innerHTML = svg('R');
}
function lightHands(lit) {
  document.querySelectorAll('.fg').forEach(e => e.setAttribute('fill', '#2a3144'));
  document.querySelectorAll('.ft').forEach(e => e.setAttribute('fill', '#8a92a8'));
  const parts = [];
  lit.slice().sort((a, b) => a.midi - b.midi).forEach(n => {
    if (!n.f) { parts.push(noteName(n.midi) + ' (?)'); return; }
    const r = $('f' + n.hand + n.f), t = $('t' + n.hand + n.f);
    if (r) { r.setAttribute('fill', score.tracks[n.tr].color); t.setAttribute('fill', '#04121f'); }
    parts.push(`${noteName(n.midi)} → ${n.hand === 'R' ? 'right' : 'left'} ${n.f}`);
  });
  $('nextTxt').textContent = parts.join('   ·   ') || '–';
}

