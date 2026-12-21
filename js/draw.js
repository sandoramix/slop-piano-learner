'use strict';
// ====================================================================
// drawing
// ====================================================================
const lane = $('lane'), ov = $('ov'), sheetCv = $('sheet');
let ovBase = document.createElement('canvas');
function resizeCanvases() {
  // large screens: from where the stage starts down to the bottom of the window (see the matching CSS)
  const top = $('stageWrap').getBoundingClientRect().top + scrollY;
  document.documentElement.style.setProperty('--stageH', Math.max(380, Math.floor(innerHeight - top - 14)) + 'px');
  const dpr = window.devicePixelRatio || 1;
  $('stageInner').style.setProperty('--stageW', $('stageWrap').clientWidth + 'px');   // sheet stays screen-wide over a zoomed keyboard
  for (const c of [lane, ov, sheetCv]) { c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr); c._dpr = dpr; }
  ovBase.width = ov.width; ovBase.height = ov.height;
  if (score) drawOverviewBase();
}
function rrect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
function drawLane() {
  if (!score || document.body.dataset.view === 'sheet') return;
  const g = lane.getContext('2d'), dpr = lane._dpr || 1, W = lane.clientWidth, H = lane.clientHeight;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#0e1119'; g.fillRect(0, 0, W, H);
  // octave guides (C and F boundaries)
  g.strokeStyle = '#1a2030'; g.lineWidth = 1;
  for (let m = lo; m <= hi; m++) if (m % 12 === 0 || m % 12 === 5) {
    const x = Math.round(geom[m].x * W) + .5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
  }
  if (mode === 'free') { drawFree(g, W, H); return; }
  const t1 = pos + H / PPS;
  // beat + measure lines
  const bs = score.beats;
  for (let i = lb(bs, pos - 0.01, byT); i < bs.length && bs[i].t <= t1; i++) {
    const y = Math.round(H - (bs[i].t - pos) * PPS) + .5;
    g.strokeStyle = bs[i].strong ? '#3a4560' : '#1c2333'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
  }
  g.fillStyle = '#56607a'; g.font = '11px system-ui'; g.textAlign = 'left'; g.textBaseline = 'bottom';
  const ms = score.measures;
  for (let i = lb(ms, pos - 0.01, byT0); i < ms.length && ms[i].t0 <= t1; i++)
    g.fillText('bar ' + (i + 1), 4, H - (ms[i].t0 - pos) * PPS - 2);
  // range markers
  [[startT, 'START'], [endT, 'END']].forEach(([t, lab]) => {
    const y = H - (t - pos) * PPS;
    if (y < -2 || y > H + 2) return;
    g.strokeStyle = '#ffb84d'; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ffb84d'; g.textAlign = 'right'; g.fillText(lab, W - 4, y - 2);
  });
  // notes
  const nextSet = new Set(ptr < endPtr && steps[ptr] ? steps[ptr].notes : []);
  const lm = $('lblMode').value;
  const sn = score.notes;
  g.font = 'bold 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'bottom';
  for (let i = lb(sn, pos - score.maxD - 0.01, byT); i < sn.length && sn[i].t <= t1; i++) {
    const n = sn[i], tr = score.tracks[n.tr], rl = role(n);
    if (rl === 'hide') continue;
    const y1 = H - (n.t - pos) * PPS, h = Math.max(n.d * PPS, 10), y0 = y1 - h;
    if (y0 > H || y1 < 0) continue;
    const ge = geom[n.midi]; if (!ge) continue;
    const x = ge.x * W + 1, w = ge.w * W - 2;
    const inRange = n.t >= startT - 1e-3 && n.t < endT - 1e-3;
    let col = tr.color, a = (rl === 'show' || rl === 'backing') ? 0.35 : inRange ? 1 : 0.28;
    if (rl === 'play') { if (n.state === 1) { col = '#3ddc84'; a *= 0.6; } else if (n.state === 2) { col = '#666'; } }
    g.globalAlpha = a; g.fillStyle = col; rrect(g, x, y0, w, h - 1, 4); g.fill();
    if (nextSet.has(n)) { g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2; rrect(g, x, y0, w, h - 1, 4); g.stroke(); g.lineWidth = 1; }
    if (lm !== 'none' && rl !== 'backing' && w >= 12 && h >= 14) {
      const lab = lm === 'names' ? noteName(n.midi) : !n.f ? '?' : (w >= 24 ? n.hand + n.f : String(n.f));
      g.globalAlpha = Math.min(1, a + .2); g.fillStyle = '#04101c';
      g.font = (lm === 'fing' ? 'bold 13px' : 'bold 10px') + ' system-ui';
      g.fillText(lab, x + w / 2, Math.min(y1, H) - 3);
    }
  }
  g.globalAlpha = 1;
  // hit line
  g.fillStyle = '#ffb84d'; g.fillRect(0, H - 2, W, 2);
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = 'bold 22px system-ui';
  if (running && pos < startT - 0.01) {
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = 'bold 56px system-ui';
    g.fillText(String(Math.ceil((startT - pos) / (LEAD / 3))), W / 2, H / 2);
  } else if (waiting && running) {
    g.fillStyle = 'rgba(255,184,77,.9)'; g.fillText('Waiting — play the lit keys', W / 2, 26);
  }
}
// Free mode: no time axis. Steps are evenly spaced in order; the current one sits on the hit line.
function drawFree(g, W, H) {
  const SP = 58, BH = 46, base = H - 32, lm = $('lblMode').value;
  const yOf = si => base - (si - fpos) * SP;              // bottom edge of step si
  const first = Math.max(startPtr, Math.floor(fpos) - 1), last = Math.min(endPtr - 1, Math.ceil(fpos + H / SP) + 1);
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '11px system-ui';
  for (let si = first; si <= last; si++) {
    const s = steps[si], yb = yOf(si);
    if (yb < -BH || yb > H + BH) continue;
    g.strokeStyle = '#161c2a'; g.beginPath(); g.moveTo(0, yb + 4.5); g.lineTo(W, yb + 4.5); g.stroke();
    const bar = lb(score.measures, s.t + 1e-6, byT0) - 1;
    const pbar = si > startPtr ? lb(score.measures, steps[si - 1].t + 1e-6, byT0) - 1 : -1;
    if (bar !== pbar) { g.fillStyle = '#56607a'; g.fillText('bar ' + (bar + 1), 4, yb - BH / 2); }
  }
  g.textAlign = 'center'; g.textBaseline = 'bottom';
  for (let si = first; si <= last; si++) {
    const s = steps[si], yb = yOf(si);
    if (yb < -BH || yb > H + BH) continue;
    const done = si < ptr, cur = si === ptr;
    s.notes.forEach(n => {
      const ge = geom[n.midi]; if (!ge) return;
      const x = ge.x * W + 1, w = ge.w * W - 2;
      g.globalAlpha = done ? 0.3 : cur ? 1 : Math.max(0.35, 0.95 - (si - ptr) * 0.1);
      g.fillStyle = done ? '#3ddc84' : score.tracks[n.tr].color;
      rrect(g, x, yb - BH, w, BH - 3, 5); g.fill();
      if (cur) { g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2; rrect(g, x, yb - BH, w, BH - 3, 5); g.stroke(); g.lineWidth = 1; }
      if (lm !== 'none' && w >= 12) {
        const lab = lm === 'names' ? noteName(n.midi) : !n.f ? '?' : (w >= 24 ? n.hand + n.f : String(n.f));
        g.globalAlpha = 1; g.fillStyle = '#04101c'; g.font = 'bold 13px system-ui'; g.fillText(lab, x + w / 2, yb - 8);
      }
    });
  }
  g.globalAlpha = 1;
  g.fillStyle = '#ffb84d'; g.fillRect(0, H - 2, W, 2);
  g.fillStyle = '#56607a'; g.font = '12px system-ui'; g.textBaseline = 'middle';
  g.fillText(ptr >= endPtr ? 'Range complete 🎉' : 'Free mode: no rhythm. Play the lit keys at your own pace; the notes after it are lined up above.', W / 2, 16);
}
function drawOverviewBase() {
  const g = ovBase.getContext('2d'), dpr = ov._dpr || 1, W = ov.clientWidth, H = ov.clientHeight;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#0e1119'; g.fillRect(0, 0, W, H);
  const span = score.hi - score.lo + 1, rh = Math.max(1.5, (H - 4) / span);
  score.notes.forEach(n => {
    const tr = score.tracks[n.tr], rl = role(n); if (rl === 'hide') return;
    g.fillStyle = tr.color; g.globalAlpha = rl === 'play' ? 0.9 : 0.3;
    g.fillRect(n.t / score.end * W, 2 + (score.hi - n.midi) / span * (H - 4), Math.max(1, n.d / score.end * W), rh);
  });
  g.globalAlpha = 1; g.fillStyle = '#2b3142';
  score.measures.forEach(m => { g.fillRect(Math.round(m.t0 / score.end * W), 0, 1, 5); });
}
function drawOverview() {
  if (!score || !ov.width || !ov.height || !ovBase.width || !ovBase.height) return;    // hidden (landscape): nothing to draw
  const g = ov.getContext('2d'), dpr = ov._dpr || 1, W = ov.clientWidth, H = ov.clientHeight;
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(ovBase, 0, 0);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const x0 = startT / score.end * W, x1 = endT / score.end * W;
  g.fillStyle = 'rgba(77,163,255,.18)'; g.fillRect(x0, 0, x1 - x0, H);
  g.fillStyle = '#4da3ff'; g.fillRect(x0, 0, 2, H); g.fillRect(x1 - 2, 0, 2, H);
  const px = Math.max(0, Math.min(1, pos / score.end)) * W;
  g.fillStyle = '#ffb84d'; g.fillRect(px - 1, 0, 2, H);
}
let lastInfo = '';
function updateInfo() {
  if (!score) return;
  let mi = lb(score.measures, pos, byT0) - 1; mi = Math.max(0, Math.min(score.measures.length - 1, mi));
  const s = `bar ${mi + 1}/${score.measures.length} · practicing bars ${rangeA + 1}–${rangeB + 1} · step ${Math.min(ptr, endPtr) - lb(steps, startT - 1e-3, byT)}/${endPtr - lb(steps, startT - 1e-3, byT)}` +
            (loops ? ` · loops ${loops}` : '');
  if (s !== lastInfo) { $('info').textContent = s; lastInfo = s; }
}

// overview interaction: drag = pick range, click = from bar to end
let drag = null;
function measureAtX(x) {
  const t = x / ov.clientWidth * score.end;
  return Math.max(0, Math.min(score.measures.length - 1, lb(score.measures, t + 1e-6, byT0) - 1));
}
ov.addEventListener('pointerdown', e => {
  if (!score) return; ov.setPointerCapture(e.pointerId);
  const r = ov.getBoundingClientRect(); const m = measureAtX(e.clientX - r.left);
  drag = { m0: m, moved: false };
});
ov.addEventListener('pointermove', e => {
  if (!drag) return;
  const r = ov.getBoundingClientRect(); const m = measureAtX(e.clientX - r.left);
  if (m !== drag.m0) drag.moved = true;
  if (drag.moved) setRange(Math.min(drag.m0, m), Math.max(drag.m0, m));
});
ov.addEventListener('pointerup', () => {
  if (drag && !drag.moved) setRange(drag.m0, score.measures.length - 1);
  drag = null;
});

