import { GROUP, isBlack, keyX, type Hand } from './util';
import type { Note, Score } from './score';

// fingering. Uses fingering marks from MusicXML if present, else a
// cost-based search (dynamic programming) per hand.
// Left hand is mirrored (pitch negated) so "higher" always means toward finger 5.
const STRETCH = [0, 4, 6, 9, 11];                 // comfy semitone span by finger distance
const MAXREACH = [0, 6, 9, 11, 14];               // absolute max span by finger distance (1-5 = octave+2)
interface Group { t0: number; nw: Note[]; held: Note[] }
interface FState { fingers: number[]; cost: number; best: number; back: number }
interface Layer { states: FState[]; ps: number[]; e: number[]; map: Map<number, Note[]>; newMask: boolean[]; newIdx: number[]; idx: Map<number, number> }
function noteCost(midi: number, f: number) {
  if (isBlack(midi)) return f === 1 ? 2.5 : f === 5 ? 1.2 : 0;
  return (f === 4 || f === 5) ? 0.3 : 0;
}
function pairCost(dE: number, k: number) {
  let c = Math.abs(dE - 1.8 * k) * 0.35;
  if (dE > STRETCH[k]) c += (dE - STRETCH[k]) * 2;
  return c;
}
// after a big jump the hand re-lands: prefer thumb or pinky on either end of the jump
const leapCost = (f0: number, f1: number) => 4 + (f0 === 1 || f0 === 5 ? 0 : 0.8) + (f1 === 1 || f1 === 5 ? 0 : 0.8);
function tc(e0: number, f0: number, e1: number, f1: number) {                      // cost of moving (pitch,finger) -> (pitch,finger)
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
// With "fits", notes the hand cannot keep while it plays the next ones are let go (Note.hold): the pedal carries them.
function onsetLayers(notes: Note[], fits?: (g: Group) => boolean): Group[] {
  const groups: Group[] = []; let cur: Group | null = null;
  for (const n of notes) {
    if (cur && n.t - cur.t0 <= GROUP) cur.nw.push(n);
    else { cur = { t0: n.t, nw: [n], held: [] }; groups.push(cur); }
  }
  let sounding: Note[] = [];
  groups.forEach(g => {
    const fresh = new Set(g.nw.map(n => n.m0));
    g.held = sounding.filter(n => n.t + n.d > g.t0 + HOLD_EPS && !fresh.has(n.m0));
    while (fits && g.held.length && !fits(g)) {
      const lo = Math.min(...g.nw.map(n => n.m0)), hi = Math.max(...g.nw.map(n => n.m0)), away = (n: Note) => Math.max(n.m0 - lo, hi - n.m0);
      const far = g.held.reduce((a, b) => (away(b) > away(a) ? b : a));
      far.hold = g.t0 - far.t; g.held = g.held.filter(n => n !== far);
    }
    sounding = g.held.concat(g.nw);
  });
  return groups;
}
function fingerOptions(g: Group, H: Hand, anySpan = false): Layer | null {
  const map = new Map<number, Note[]>();
  g.held.concat(g.nw).forEach(n => { if (!map.has(n.m0)) map.set(n.m0, []); map.get(n.m0)!.push(n); });
  const ps = [...map.keys()].sort((a, b) => (H === 'R' ? a - b : b - a));
  const n = ps.length; if (n > 5) return null;          // more than 5 fingers needed: not playable by one hand
  const e = ps.map(m => H === 'R' ? m : -m);
  const fresh = new Set(g.nw.map(x => x.m0));
  const newMask = ps.map(m => fresh.has(m));
  const newIdx: number[] = []; newMask.forEach((b, i) => { if (b) newIdx.push(i); });
  const fixed = ps.map((m, i) => newMask[i] ? (map.get(m)!.find(x => x.fing)?.fing || 0) : 0);
  const combos: number[][] = [];
  const rec = (i: number, last: number, cur: number[]) => {
    if (i === n) { combos.push(cur.slice()); return; }
    for (let f = last + 1; f <= 5 - (n - 1 - i); f++) { cur.push(f); rec(i + 1, f, cur); cur.pop(); }
  };
  rec(0, 0, []);
  // hard physical limit: each finger pair can only reach so many semitones
  let use = anySpan ? combos : combos.filter(c => c.every((f, i) => i === 0 || e[i] - e[i - 1] <= MAXREACH[f - c[i - 1]]));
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
    return { fingers: c, cost, best: 0, back: -1 };
  });
  return { states, ps, e, map, newMask, newIdx, idx: new Map(ps.map((m, i) => [m, i])) };
}
function fingerTrans(Lp: Layer, p: FState, Lc: Layer, s: FState) {
  let cons = 0;                                    // a held note must keep the same finger
  Lc.ps.forEach((m, k) => {
    if (Lc.newMask[k]) return;
    const kk = Lp.idx.get(m);
    if (kk !== undefined && p.fingers[kk] !== s.fingers[k]) cons += 1000;
  });
  const a0 = Lp.newIdx[0], a1 = Lp.newIdx[Lp.newIdx.length - 1], b0 = Lc.newIdx[0], b1 = Lc.newIdx[Lc.newIdx.length - 1];
  return cons + (tc(Lp.e[a0], p.fingers[a0], Lc.e[b0], s.fingers[b0]) + tc(Lp.e[a1], p.fingers[a1], Lc.e[b1], s.fingers[b1])) / 2;
}
function fingerHand(H: Hand, notes: Note[]) {
  let L: Layer[] = []; const doubled: [Note[], Note[]][] = [];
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
      Ly.ps.forEach((m, k) => { if (Ly.newMask[k]) Ly.map.get(m)!.forEach(n => { n.f = s.fingers[k]; }); });
      bi = s.back;
    }
    L = [];
  };
  onsetLayers(notes, g => !!fingerOptions(g, H)).forEach(g => {
    // too wide to strike at once: rolled from one end to the other, so any stretch between fingers will do.
    // More than five keys: a finger takes two neighbours, numbered below.
    const spare: Note[] = []; let nw = g.nw;
    for (;;) {
      const ps = [...new Set(nw.map(n => n.m0))].sort((a, b) => a - b); if (ps.length <= 5) break;
      let k = 1; for (let i = 2; i < ps.length; i++) if (ps[i] - ps[i - 1] < ps[k] - ps[k - 1]) k = i;
      spare.push(...nw.filter(n => n.m0 === ps[k])); nw = nw.filter(n => n.m0 !== ps[k]);
    }
    const o = fingerOptions({ ...g, nw }, H) ?? fingerOptions({ ...g, nw, held: [] }, H, true); if (o) L.push(o);
    if (spare.length) doubled.push([spare, nw]);
  });
  flush();
  for (const [spare, nw] of doubled) for (const n of spare) n.f = nw.reduce((a, b) => (Math.abs(b.m0 - n.m0) < Math.abs(a.m0 - n.m0) ? b : a)).f;
}

// Single-track piano files: decide, chord by chord, which notes go to which hand.
// Lower notes -> left, upper -> right (a split point over everything currently sounding, held notes
// included). A hand can't hold >5 notes or span much more than an octave, so those splits are heavily
// penalised, and a held note must stay in the same hand. Viterbi over split points, preferring small
// hand movement and the usual registers.
function assignHands(notes: Note[]) {
  const layers = onsetLayers(notes).map(g => {
    const map = new Map<number, Note[]>();
    g.held.concat(g.nw).forEach(n => { if (!map.has(n.m0)) map.set(n.m0, []); map.get(n.m0)!.push(n); });
    const ps = [...map.keys()].sort((a, b) => a - b);
    return { map, ps, rank: new Map(ps.map((m, i) => [m, i])), heldP: [...new Set(g.held.map(n => n.m0))], newP: new Set(g.nw.map(n => n.m0)) };
  });
  const ev = (p: number[]) => p.length ? { c: (p[0] + p[p.length - 1]) / 2, span: p[p.length - 1] - p[0] } : null;
  const own = (p: number[], h: { c: number; span: number } | null) => {
    if (!h) return 0;
    let c = 0;
    if (p.length > 5) c += 40 * (p.length - 5);
    if (h.span > 14) c += 40 + (h.span - 14) * 5; else if (h.span > 9) c += (h.span - 9) * 1.2;
    return c;
  };
  interface HState { s: number; cost: number; cL: number; cR: number; back: number }
  let prev: HState[] = [{ cL: 48, cR: 72, cost: 0, back: 0, s: 0 }], prevLy: (typeof layers)[number] | null = null;
  const hist: HState[][] = [];
  for (const Ly of layers) {
    const ps = Ly.ps, states: HState[] = [];
    for (let s = 0; s <= ps.length; s++) {
      const Lp = ps.slice(0, s), Rp = ps.slice(s), L = ev(Lp), R = ev(Rp);
      let nl = 0, nr = 0;                            // a chord struck together is normally one hand's job
      ps.forEach((m, i) => { if (Ly.newP.has(m)) { if (i < s) nl++; else nr++; } });
      const base = own(Lp, L) + own(Rp, R) + (nl && nr ? 2 : 0) + (L ? 0.03 * Math.max(0, L.c - 60) : 0) + (R ? 0.03 * Math.max(0, 60 - R.c) : 0);
      let best = Infinity, bi = 0, cL = 0, cR = 0;
      prev.forEach((p, pi) => {
        let c = p.cost + (L ? 0.15 * Math.min(24, Math.abs(L.c - p.cL)) : 0) + (R ? 0.15 * Math.min(24, Math.abs(R.c - p.cR)) : 0);
        if (prevLy) Ly.heldP.forEach(m => {          // a held note can't change hands
          const rp = prevLy!.rank.get(m);
          if (rp !== undefined && (rp < p.s) !== (Ly.rank.get(m)! < s)) c += 60;
        });
        if (c < best) { best = c; bi = pi; cL = L ? L.c : p.cL; cR = R ? R.c : p.cR; }
      });
      states.push({ s, cost: best + base, cL, cR, back: bi });
    }
    hist.push(states); prev = states; prevLy = Ly;
  }
  let bi = 0; prev.forEach((st, i) => { if (st.cost < prev[bi].cost) bi = i; });
  for (let i = layers.length - 1; i >= 0; i--) {
    const st = hist[i][bi], { map, ps } = layers[i];
    ps.forEach((m, k) => map.get(m)!.forEach(n => { n.hand = k < st.s ? 'L' : 'R'; }));
    bi = st.back;
  }
}
/** Give every note a hand and a finger. */
export function fingerAll(sc: Score) {
  sc.notes.forEach(n => { n.f = 0; n.hand = ''; n.hold = undefined; });
  const split: Note[] = [];
  sc.notes.forEach(n => { const h = sc.tracks[n.tr].hand; if (h === 'split') split.push(n); else n.hand = h ?? 'R'; });
  assignHands(split);
  for (const H of ['R', 'L'] as Hand[]) fingerHand(H, sc.notes.filter(n => n.hand === H));
}



