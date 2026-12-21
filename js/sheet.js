'use strict';
// ====================================================================
// sheet music view: the whole score as lines of grand staff, in a box you can scroll
// Notation is derived from the score: pitch spelling from an estimated key, note shapes from
// durations, bar lines from the measures. Rests, beams and ties are not drawn.
// ====================================================================
const INK = '#d6dbeb', STAFF_LINE = '#56607a';
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];                 // C D E F G A B
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];                // F C G D A E B (letter indices)
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];                 // B E A D G C F
// diatonic step numbers (octave*7 + letter) of key-signature symbols, per clef
const KS_STEPS = { R: { '#': [38, 35, 39, 36, 33, 37, 34], b: [34, 37, 33, 36, 32, 35, 31] },
                   L: { '#': [24, 21, 25, 22, 19, 23, 20], b: [20, 23, 19, 22, 18, 21, 17] } };
const STAFF = { R: { bottom: 30, top: 38, mid: 34 }, L: { bottom: 18, top: 26, mid: 22 } };   // E4..F5 and G2..A3

function estimateKey(sc) {
  const w = new Array(12).fill(0);
  sc.notes.forEach(n => { w[n.m0 % 12] += Math.min(2, n.d) + 0.05; });
  let best = 0, bs = -1;
  for (let k = -6; k <= 6; k++) {
    const tonic = ((k * 7) % 12 + 12) % 12;
    let s = 0; [0, 2, 4, 5, 7, 9, 11].forEach(i => { s += w[(tonic + i) % 12]; });
    s -= Math.abs(k) * 0.002 * (w.reduce((a, b) => a + b, 0));      // prefer simpler signatures on ties
    if (s > bs) { bs = s; best = k; }
  }
  return best;
}
function sigAlters(k) {
  const a = [0, 0, 0, 0, 0, 0, 0];
  if (k > 0) SHARP_ORDER.slice(0, k).forEach(l => { a[l] = 1; });
  if (k < 0) FLAT_ORDER.slice(0, -k).forEach(l => { a[l] = -1; });
  return a;
}
function spell(midi, sig, k) {
  const pc = midi % 12, cands = [];
  for (let li = 0; li < 7; li++) { const a = ((pc - LETTER_PC[li] + 18) % 12) - 6; if (a >= -1 && a <= 1) cands.push({ li, alter: a }); }
  let c = cands.find(x => x.alter === sig[x.li]);                   // fits the key signature
  if (!c) c = cands.find(x => x.alter === 0);                       // else a natural if there is one
  if (!c) c = cands.find(x => x.alter === (k >= 0 ? 1 : -1)) || cands[0];
  const oct = Math.round((midi - c.alter - LETTER_PC[c.li]) / 12) - 1;
  return { li: c.li, alter: c.alter, oct, step: oct * 7 + c.li };
}

let bottomClef = 'auto';   // user setting: 'auto', 'R' (always treble) or 'L' (always bass)
function buildSheet(sc) {
  const key = estimateKey(sc), sig = sigAlters(key);
  const ms = sc.measures, M = ms.length, per = Array.from({ length: M }, () => []);
  let mi = 0;
  for (const n of sc.notes) { while (mi < M - 1 && n.t >= ms[mi].t1 - 1e-6) mi++; per[mi].push(n); }
  // the lower staff gets a treble clef when the left hand stays up there, as printed music would
  const low = sc.notes.filter(n => n.hand === 'L').map(n => n.m0).sort((a, b) => a - b);
  const high = low.length && low[0] >= 53 && low[low.length >> 1] >= 60;
  const clef = { R: 'R', L: bottomClef !== 'auto' ? bottomClef : high ? 'R' : 'L' };   // 'R' treble, 'L' bass
  const bt = sc.beats, meas = [], led = { upT: 0, dnT: 0, upB: 0, dnB: 0 };
  for (let m = 0; m < M; m++) {
    const t0 = ms[m].t0, t1 = ms[m].t1, ns = per[m];
    const b0 = lb(bt, t0 - 1e-6, byT); let b1 = b0; while (b1 < bt.length && bt[b1].t < t1 - 1e-6) b1++;
    const q = b1 - b0 >= 2 ? (bt[b1 - 1].t - bt[b0].t) / (b1 - b0 - 1) : Math.max(0.05, (t1 - t0) / 4);
    const acc = {}, groups = []; let cur = null;
    ns.forEach(n => {
      if (cur && n.t - cur.t <= GROUP) cur.notes.push(n); else { cur = { t: n.t, notes: [n] }; groups.push(cur); }
      const sp = spell(n.m0, sig, key); n._sp = sp;
      const st = n.hand === 'L' ? 'L' : 'R'; n._st = st;
      const ak = st + sp.li + '_' + sp.oct, inForce = ak in acc ? acc[ak] : sig[sp.li];
      n._acc = inForce === sp.alter ? '' : sp.alter === 1 ? '#' : sp.alter === -1 ? 'b' : 'n';
      acc[ak] = sp.alter;
      const r = n.d / q;
      n._dur = r >= 3.5 ? 4 : r >= 2.5 ? 3 : r >= 1.75 ? 2 : r >= 1.25 ? 1.5 : r >= 0.75 ? 1 : r >= 0.375 ? 0.5 : 0.25;
      const S = STAFF[clef[st]];
      if (st === 'R') { led.upT = Math.max(led.upT, Math.floor((sp.step - S.top) / 2)); led.dnT = Math.max(led.dnT, Math.floor((S.bottom - sp.step) / 2)); }
      else { led.upB = Math.max(led.upB, Math.floor((sp.step - S.top) / 2)); led.dnB = Math.max(led.dnB, Math.floor((S.bottom - sp.step) / 2)); }
    });
    let x = 0;
    groups.forEach((gr, i) => {
      gr.acc = gr.notes.some(n => n._acc);
      if (i === 0) x = 1.3 + (gr.acc ? 1.3 : 0);
      else x += 1.5 + 1.7 * Math.sqrt(Math.min(4, (gr.t - groups[i - 1].t) / q)) + (gr.acc ? 1.3 : 0);
      gr.x = x;
      ['R', 'L'].forEach(st => {
        const sn = gr.notes.filter(n => n._st === st).sort((a, b) => a._sp.step - b._sp.step);
        if (!sn.length) return;
        const avg = sn.reduce((a, n) => a + n._sp.step, 0) / sn.length, up = avg < STAFF[clef[st]].mid;
        const flip = new Array(sn.length).fill(false);
        if (up) for (let j = 1; j < sn.length; j++) flip[j] = sn[j]._sp.step - sn[j - 1]._sp.step === 1 && !flip[j - 1];
        else for (let j = sn.length - 2; j >= 0; j--) flip[j] = sn[j + 1]._sp.step - sn[j]._sp.step === 1 && !flip[j + 1];
        gr[st] = { sn, up, flip, minDur: Math.min(...sn.map(n => n._dur)) };
      });
    });
    const last = groups[groups.length - 1];
    const w = last ? last.x + 1.0 + 0.9 * Math.sqrt(Math.min(4, Math.max(0, (t1 - last.t) / q))) : 4;
    meas.push({ w, groups });
  }
  ['upT', 'dnT', 'upB', 'dnB'].forEach(k => { led[k] = Math.min(k === 'dnB' && clef.L === 'R' ? 10 : 4, led[k]); });
  return { key, sig, meas, led, M, clef };
}

// ---------- glyphs (drawn as paths so no music font is needed) ----------
function accSharp(g, x, y, s) {
  g.lineWidth = Math.max(1, 0.11 * s); g.beginPath();
  g.moveTo(x - 0.2 * s, y - 1.15 * s); g.lineTo(x - 0.2 * s, y + 1.3 * s);
  g.moveTo(x + 0.2 * s, y - 1.3 * s); g.lineTo(x + 0.2 * s, y + 1.15 * s); g.stroke();
  g.lineWidth = 0.28 * s; g.beginPath();
  g.moveTo(x - 0.5 * s, y - 0.05 * s); g.lineTo(x + 0.5 * s, y - 0.45 * s);
  g.moveTo(x - 0.5 * s, y + 0.5 * s); g.lineTo(x + 0.5 * s, y + 0.1 * s); g.stroke();
}
function accFlat(g, x, y, s) {
  g.lineWidth = Math.max(1, 0.11 * s); g.beginPath();
  g.moveTo(x - 0.22 * s, y - 1.9 * s); g.lineTo(x - 0.22 * s, y + 0.55 * s); g.stroke();
  g.lineWidth = 0.2 * s; g.beginPath(); g.moveTo(x - 0.22 * s, y + 0.55 * s);
  g.bezierCurveTo(x + 0.75 * s, y + 0.15 * s, x + 0.8 * s, y - 0.95 * s, x - 0.22 * s, y - 0.45 * s); g.stroke();
}
function accNat(g, x, y, s) {
  g.lineWidth = Math.max(1, 0.11 * s); g.beginPath();
  g.moveTo(x - 0.22 * s, y - 1.3 * s); g.lineTo(x - 0.22 * s, y + 0.55 * s);
  g.moveTo(x + 0.22 * s, y - 0.55 * s); g.lineTo(x + 0.22 * s, y + 1.3 * s); g.stroke();
  g.lineWidth = 0.24 * s; g.beginPath();
  g.moveTo(x - 0.22 * s, y - 0.4 * s); g.lineTo(x + 0.22 * s, y - 0.6 * s);
  g.moveTo(x - 0.22 * s, y + 0.6 * s); g.lineTo(x + 0.22 * s, y + 0.4 * s); g.stroke();
}
const drawAcc = (g, a, x, y, s) => (a === '#' ? accSharp : a === 'b' ? accFlat : accNat)(g, x, y, s);
// treble clef; (x, y) = on the G line, y grows downward
function drawGClef(g, x, y, s) {
  const P = (px, py) => [x + px * s, y - py * s];
  g.lineWidth = 0.2 * s; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
  let a, b, c, d;
  [a] = [P(-0.55, -2.05)]; g.moveTo(...a);
  b = P(-0.5, -3.0); c = P(0.55, -3.05); d = P(0.55, -2.1); g.bezierCurveTo(...b, ...c, ...d);        // bottom hook
  b = P(0.62, -0.6); c = P(0.5, 2.2); d = P(0.28, 3.2); g.bezierCurveTo(...b, ...c, ...d);            // up the stem
  b = P(-0.35, 4.3); c = P(0.05, 5.0); d = P(0.4, 4.6); g.bezierCurveTo(...b, ...c, ...d);            // top lobe, left
  b = P(0.85, 4.1); c = P(0.6, 2.6); d = P(0.28, 1.2); g.bezierCurveTo(...b, ...c, ...d);              // back down
  b = P(0.0, -0.1); c = P(0.0, -1.2); d = P(0.4, -1.25); g.bezierCurveTo(...b, ...c, ...d);            // bowl bottom
  b = P(1.35, -1.3); c = P(1.4, 0.9); d = P(0.45, 1.0); g.bezierCurveTo(...b, ...c, ...d);             // bowl right
  b = P(-0.55, 1.1); c = P(-0.6, -0.3); d = P(0.15, -0.35); g.bezierCurveTo(...b, ...c, ...d);         // inner curl
  g.stroke(); g.lineCap = 'butt';
}
// bass clef; (x, y) = on the F line
function drawFClef(g, x, y, s) {
  const P = (px, py) => [x + px * s, y - py * s];
  g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(x - 0.35 * s, y - 0.02 * s, 0.42 * s, 0, 7); g.fill();
  g.lineWidth = 0.22 * s; g.lineCap = 'round'; g.beginPath(); g.moveTo(...P(-0.7, 0.35));
  g.bezierCurveTo(...P(-0.2, 1.15), ...P(1.4, 1.0), ...P(1.35, -0.5));
  g.bezierCurveTo(...P(1.3, -1.7), ...P(0.3, -2.6), ...P(-0.95, -3.1)); g.stroke(); g.lineCap = 'butt';
  g.beginPath(); g.arc(...P(1.95, 0.5), 0.2 * s, 0, 7); g.fill(); g.beginPath(); g.arc(...P(1.95, -0.5), 0.2 * s, 0, 7); g.fill();
}

// ---------- lines, scrolling ----------
const sheetScroll = $('sheetScroll');
// follow: keep the current line in view; scrolling by hand turns it off until Play, a step button or "Current bar"
const SH = { key: '', sd: null, lines: [], hits: [], sysH: 0, space: -1, follow: true, target: null };
function sheetLines(SD, avail, s) {
  const key = Math.round(avail) + '|' + s.toFixed(2);
  if (SH.key === key && SH.sd === SD) return SH.lines;
  if (SH.sd !== SD) { SH.follow = true; sheetScroll.scrollTop = 0; }
  const lines = []; let m = 0;
  while (m < SD.M) {
    let w = 0, e = m;
    while (e < SD.M && (e === m || w + SD.meas[e].w * s <= avail)) { w += SD.meas[e].w * s; e++; }
    lines.push([m, e - 1, w]); m = e;
  }
  SH.key = key; SH.lines = lines; SH.sd = SD; SH.target = null;
  return lines;
}
function sheetCursorMeasure() {
  let t;
  if (mode === 'free') { const st = steps[Math.min(ptr, endPtr - 1)]; t = st ? st.t : startT; }
  else t = Math.max(pos, startT);
  return Math.max(0, Math.min(score.measures.length - 1, lb(score.measures, t + 1e-6, byT0) - 1));
}
function followSheet() { SH.follow = true; SH.target = null; }
function unfollowSheet() {
  if (sheetScroll.scrollHeight > sheetScroll.clientHeight + 2) SH.follow = false;
}
['touchmove', 'wheel'].forEach(ev => sheetScroll.addEventListener(ev, unfollowSheet, { passive: true }));
sheetScroll.addEventListener('pointerdown', e => { if (e.offsetX > sheetScroll.clientWidth) unfollowSheet(); });   // scrollbar drag
$('followBtn').onclick = followSheet;

function drawSheet() {
  if (!score || document.body.dataset.view === 'falling') return;
  const g = sheetCv.getContext('2d'), dpr = sheetCv._dpr || 1, W = sheetCv.clientWidth, H = sheetCv.clientHeight;
  if (W < 20 || H < 20) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#0e1119'; g.fillRect(0, 0, W, H);
  const SD = score._sheet || (score._sheet = buildSheet(score));
  const L = SD.led, padTop = 1.7, gapU = Math.max(SD.clef.L === 'R' ? 4.2 : 2.6, 1.2 + L.dnT + L.upB);   // two G clefs need more room
  const total = padTop + L.upT + 4 + gapU + 4 + L.dnB + 0.9;
  const s = Math.max(5.5, Math.min(H / total, W > 1000 ? 12.5 : 10));
  const k = SD.key, nAcc = Math.abs(k), x0 = 6;
  const clefW = 4.2 * s, ksW = nAcc ? nAcc * 1.05 * s + 0.5 * s : 0, startX = x0 + clefW + ksW + 0.6 * s, avail = W - startX - 8;
  const lines = sheetLines(SD, avail, s), mi = sheetCursorMeasure();
  const sysH = SH.sysH = total * s, space = Math.max(0, Math.ceil(lines.length * sysH - H));
  if (SH.space !== space) { SH.space = space; $('sheetSpace').style.height = space + 'px'; SH.target = null; }
  if (SH.follow) {                                        // current line near the top, with some of the previous one if there is room
    const li = lines.findIndex(p => mi >= p[0] && mi <= p[1]);
    const want = Math.round(Math.max(0, Math.min(space, li * sysH - Math.max(0, H - sysH) * 0.3)));
    if (want !== SH.target) { SH.target = want; sheetScroll.scrollTo({ top: want, behavior: document.body.classList.contains('calm') ? 'auto' : 'smooth' }); }
  }
  if ($('followBtn').hidden !== SH.follow) $('followBtn').hidden = SH.follow;
  const top = sheetScroll.scrollTop;
  // what is "now"
  const cur = new Set();
  if (mode === 'demo' && running) { const sn = score.notes; for (let i = lb(sn, pos - score.maxD - 0.01, byT); i < sn.length && sn[i].t <= pos; i++) if (sn[i].t + sn[i].d > pos) cur.add(sn[i]); }
  else if (ptr < endPtr && steps[ptr]) steps[ptr].notes.forEach(n => cur.add(n));
  SH.hits = [];
  const view = { g, SD, s, L, gapU, padTop, k, nAcc, x0, clefW, startX, avail, W, cur };
  for (let i = Math.max(0, Math.floor(top / sysH)); i < lines.length && i * sysH - top < H; i++) {
    const hits = [];
    drawLine(view, lines[i], i * sysH - top, hits);
    SH.hits[i] = hits;
  }
}

function drawLine({ g, SD, s, L, gapU, padTop, k, nAcc, x0, clefW, startX, avail, W, cur }, pg, lineY, hits) {
  const yTT = lineY + (padTop + L.upT) * s, yTB = yTT + 4 * s;                         // treble top / bottom line
  const yBT = yTB + gapU * s, yBB = yBT + 4 * s;                                      // bass top / bottom line
  const stepY = (st, step) => (st === 'R' ? yTB : yBB) - (step - STAFF[SD.clef[st]].bottom) * s / 2;
  const f = Math.min(1.35, avail / pg[2]);
  g.globalAlpha = 1; g.lineWidth = 1;
  // staves, clefs, key signature
  g.strokeStyle = STAFF_LINE; g.fillStyle = INK; g.lineWidth = 1;
  const x1 = Math.min(W - 4, startX + pg[2] * f + 2);
  for (let i = 0; i < 5; i++) {
    [yTT, yBT].forEach(y0 => { const y = Math.round(y0 + i * s) + .5; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); });
  }
  g.beginPath(); g.moveTo(x0 + .5, yTT); g.lineTo(x0 + .5, yBB); g.stroke();
  g.strokeStyle = INK; g.fillStyle = INK;
  drawGClef(g, x0 + 1.2 * s, stepY('R', 32), s);
  if (SD.clef.L === 'R') drawGClef(g, x0 + 1.2 * s, stepY('L', 32), s);
  else drawFClef(g, x0 + 1.4 * s, stepY('L', 24), s);
  if (nAcc) ['R', 'L'].forEach(st => {
    for (let i = 0; i < nAcc; i++) drawAcc(g, k > 0 ? '#' : 'b', x0 + clefW + (i + 0.5) * 1.05 * s, stepY(st, KS_STEPS[SD.clef[st]][k > 0 ? '#' : 'b'][i]), s * 0.8);
  });
  let mx = startX;
  g.font = Math.max(10, Math.round(s * 0.8)) + 'px system-ui'; g.textAlign = 'left'; g.textBaseline = 'bottom';
  for (let m = pg[0]; m <= pg[1]; m++) {
    const me = SD.meas[m], mw = me.w * s * f, dimM = m < rangeA || m > rangeB;
    hits.push([mx, mx + mw, m]);
    g.globalAlpha = 1; g.fillStyle = '#6c7690'; g.fillText(String(m + 1), mx + 3, yTT - (L.upT + 0.5) * s);
    g.strokeStyle = m === SD.M - 1 ? INK : STAFF_LINE; g.lineWidth = m === SD.M - 1 ? 2 : 1;
    const bx = Math.round(mx + mw) - .5; g.beginPath(); g.moveTo(bx, yTT); g.lineTo(bx, yBB); g.stroke();
    me.groups.forEach(gr => {
      const cx = mx + gr.x * s * f, isCur = gr.notes.some(n => cur.has(n));
      if (isCur) { g.globalAlpha = 1; g.fillStyle = 'rgba(255,184,77,.13)'; rrect(g, cx - 1.7 * s, yTT - (L.upT + 0.8) * s, 3.4 * s, yBB - yTT + (L.upT + L.dnB + 1.6) * s, 6); g.fill(); }
      let accCol = 0;
      ['R', 'L'].forEach(st => {
        const d = gr[st]; if (!d) return;
        const sn = d.sn;
        // ledger lines
        const S = STAFF[SD.clef[st]], hi = sn[sn.length - 1]._sp.step, lo = sn[0]._sp.step;
        g.strokeStyle = STAFF_LINE; g.lineWidth = 1; g.globalAlpha = dimM ? 0.35 : 1; g.beginPath();
        for (let l = S.top + 2; l <= hi; l += 2) { const y = Math.round(stepY(st, l)) + .5; g.moveTo(cx - 1.1 * s, y); g.lineTo(cx + 1.1 * s, y); }
        for (let l = S.bottom - 2; l >= lo; l -= 2) { const y = Math.round(stepY(st, l)) + .5; g.moveTo(cx - 1.1 * s, y); g.lineTo(cx + 1.1 * s, y); }
        g.stroke();
        // heads
        const stemX = d.up ? cx + 0.56 * s : cx - 0.56 * s;
        sn.forEach((n, j) => {
          const rl = role(n); if (rl === 'hide') return;
          const hx = d.flip[j] ? (d.up ? cx + 1.1 * s : cx - 1.1 * s) : cx, hy = stepY(st, n._sp.step);
          const dim = dimM ? 0.3 : (rl === 'show' || rl === 'backing') ? 0.5 : 1;
          let col = INK; if (n.state === 1) col = '#3ddc84'; else if (n.state === 2) col = '#7a7f90';
          if (cur.has(n)) col = score.tracks[n.tr].color;
          n._col = col; n._dim = dim;
          g.globalAlpha = dim; g.fillStyle = col; g.strokeStyle = col;
          g.beginPath(); g.ellipse(hx, hy, 0.66 * s, 0.47 * s, -0.4, 0, 7);
          if (n._dur >= 2) { g.lineWidth = Math.max(1.2, 0.14 * s); g.stroke(); } else g.fill();
          if (n._dur === 3 || n._dur === 1.5) { g.beginPath(); g.arc(hx + 1.05 * s, hy + (Math.round((n._sp.step - S.bottom)) % 2 === 0 ? -0.5 * s : 0), 0.16 * s, 0, 7); g.fill(); }
          if (n._acc) { drawAcc(g, n._acc, cx - 1.35 * s - accCol * 1.0 * s - (d.flip[j] && !d.up ? 1.1 * s : 0), hy, s * 0.8); accCol = (accCol + 1) % 3; }
        });
        // stem + flags
        if (d.minDur < 4) {
          const yLo = stepY(st, sn[0]._sp.step), yHi = stepY(st, sn[sn.length - 1]._sp.step);
          const yTip = d.up ? yHi - 3.3 * s : yLo + 3.3 * s, yFrom = d.up ? yLo : yHi;
          const live = sn.find(n => role(n) !== 'hide'); if (!live) return;
          g.globalAlpha = live._dim; g.strokeStyle = live._col; g.lineWidth = Math.max(1.2, 0.12 * s);
          g.beginPath(); g.moveTo(stemX, yFrom); g.lineTo(stemX, yTip); g.stroke();
          const nf = d.minDur <= 0.25 ? 2 : d.minDur <= 0.5 ? 1 : 0, dir = d.up ? 1 : -1;
          g.lineWidth = 0.22 * s;
          for (let i = 0; i < nf; i++) {
            const ty = yTip + dir * i * 0.95 * s * (d.up ? 1 : 1);
            g.beginPath(); g.moveTo(stemX, ty);
            g.bezierCurveTo(stemX + 0.1 * s, ty + dir * 1.0 * s, stemX + 1.25 * s, ty + dir * 1.2 * s, stemX + 0.9 * s, ty + dir * 2.5 * s); g.stroke();
          }
        }
      });
    });
    mx += mw;
  }
  g.globalAlpha = 1;
}
sheetCv.addEventListener('click', e => {
  if (!score || !SH.sysH) return;
  const r = sheetCv.getBoundingClientRect(), x = e.clientX - r.left;
  const line = SH.hits[Math.floor((e.clientY - r.top + sheetScroll.scrollTop) / SH.sysH)];
  const h = line && line.find(a => x >= a[0] && x < a[1]);
  if (h) seekBar(h[2]);
});
