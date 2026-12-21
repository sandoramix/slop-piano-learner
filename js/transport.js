'use strict';
// ====================================================================
// steps, range, transport
// ====================================================================
function buildSteps() {
  steps = [];
  const pn = score.notes.filter(n => role(n) === 'play');
  let cur = null;
  pn.forEach(n => {
    if (cur && n.t - cur.t0 <= GROUP) cur.notes.push(n);
    else { cur = { t: n.t, t0: n.t, notes: [n] }; steps.push(cur); }
  });
}
function setRange(a, b) {
  const last = score.measures.length - 1;
  rangeA = Math.max(0, Math.min(last, a)); rangeB = Math.max(rangeA, Math.min(last, b));
  $('rA').value = rangeA + 1; $('rB').value = rangeB + 1;
  $('rA').max = $('rB').max = last + 1;
  syncPart();
  resetRange();
}
// parts: 8-bar blocks as [first, last] bar indexes. A short pickup bar joins the first block, and a
// leftover of under 4 bars joins the last one.
function partsOf(measures) {
  const len = m => m.t1 - m.t0, n = measures.length, parts = [];
  let a = 0, b = n > 1 && len(measures[0]) < 0.75 * len(measures[1]) ? 8 : 7;
  while (b < n - 4) { parts.push([a, b]); a = b + 1; b += 8; }
  parts.push([a, n - 1]);
  return parts;
}
function fillParts() {
  const parts = partsOf(score.measures), s = $('partSel');
  s.innerHTML = '';
  const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); };
  add('all', 'whole song');
  if (parts.length > 1) parts.forEach(([a, b], i) => add(a + ':' + b, `${i + 1} of ${parts.length} (bars ${a + 1}–${b + 1})`));
  add('custom', 'custom bars');
  s.lastChild.hidden = true;
  s.disabled = parts.length < 2;
}
// keep the part selector in step with the range, however it was chosen (typed, dragged, clicked)
function syncPart() {
  const s = $('partSel'), v = rangeA + ':' + rangeB;
  if (rangeA === 0 && rangeB === score.measures.length - 1) s.value = 'all';
  else s.value = [...s.options].some(o => o.value === v) ? v : 'custom';
}
function resetRange() {
  score.notes.forEach(n => { n.state = 0; });
  stats = { hit: 0, miss: 0, dsum: 0, dn: 0 };
  consumed.clear(); waiting = false;
  startT = score.measures[rangeA].t0; endT = score.measures[rangeB].t1;
  ptr = lb(steps, startT - 1e-3, byT); endPtr = lb(steps, endT - 1e-3, byT);
  startPtr = ptr; fpos = ptr; freeDone = false;
  pos = startT - LEAD;
  demoPtr = lb(score.notes, pos, byT); beatPtr = lb(score.beats, pos, byT);
  $('fb').textContent = '';
}
// ---------- manual navigation: jump to a step (note/chord) or a bar, playing or not ----------
let seeked = false;                                  // moved by hand: timed modes get a short lead-in on Play
const barOf = t => Math.max(0, lb(score.measures, t + 1e-6, byT0) - 1);
function seek(i) {
  if (endPtr <= startPtr) return;
  ptr = Math.max(startPtr, Math.min(endPtr - 1, i));
  score.notes.forEach(n => { n.state = 0; });
  consumed.clear(); waiting = false; freeDone = false; seeked = !running;
  pos = steps[ptr].t; fpos = ptr;
  demoPtr = lb(score.notes, pos - 1e-3, byT); beatPtr = lb(score.beats, pos - 1e-3, byT);
  $('fb').textContent = '';
  followSheet();
}
function seekBar(m) {
  if (m < rangeA || m > rangeB) setRange(0, score.measures.length - 1);
  seek(lb(steps, score.measures[m].t0 - 1e-3, byT));
}
function stepBar(dir) {
  if (endPtr <= startPtr) return;
  const cur = barOf(steps[Math.min(ptr, endPtr - 1)].t);
  const firstOf = m => lb(steps, score.measures[m].t0 - 1e-3, byT);
  if (dir > 0) {
    let i = ptr; while (i < endPtr - 1 && barOf(steps[i].t) === cur) i++;
    seek(i);
  } else if (ptr > firstOf(cur)) seek(firstOf(cur));              // first back to the start of this bar
  else seek(ptr > startPtr ? firstOf(barOf(steps[ptr - 1].t)) : startPtr);
}
function setRunning(r) {
  running = r;
  if (mode === 'free') setBtn('playBtn', 'restart', 'Restart'); else setBtn('playBtn', r ? 'pause' : 'play', r ? 'Pause' : 'Play');
  if (r) ctx();
  keepAwake(r);
}
function finish() {
  let msg = 'Range complete 🎉';
  if (mode === 'along' && stats.hit + stats.miss > 0) {
    const avg = stats.dn ? Math.round(1000 * stats.dsum / stats.dn) : 0;
    msg = `Done: ${stats.hit}/${stats.hit + stats.miss} hit · avg off by ${avg}ms`;
  }
  if ($('loop').checked) { loops++; resetRange(); $('fb').textContent = `${msg} · loop ${loops}`; }
  else { setRunning(false); pos = endT; $('fb').textContent = msg; }
}

function hit(s, ts) {
  s.notes.forEach(n => { n.state = 1; consumed.add(K(n.midi)); flash(n.midi, 'good', 350); });
  stats.hit++; ptr++;
  if (mode === 'along') {
    const d = (ts - s.t) / speed; stats.dsum += Math.abs(d); stats.dn++;
    $('fb').textContent = Math.abs(d) < 0.08 ? '✔ on time' : d < 0 ? `early ${Math.round(-d * 1000)}ms` : `late ${Math.round(d * 1000)}ms`;
  }
}
function tryMatch() {
  if ((!running && mode !== 'free') || mode === 'demo' || !steps.length) return;
  const lat = latSec(), win = 0.35 * speed;
  let guard = 0;
  while (ptr < endPtr && guard++ < 8) {
    const s = steps[ptr];
    const ts = pos - lat * speed;
    if (mode === 'along') { if (s.t - ts > win) break; }
    else if (mode !== 'free' && s.t - pos > 0.5 * speed) break;
    if (!s.notes.every(n => activeKeys.has(K(n.midi)) && !consumed.has(K(n.midi)))) break;
    hit(s, ts);
  }
}

function frame(ts) {
  requestAnimationFrame(frame);            // first, so a drawing error can never stop the loop
  const dtReal = Math.min(0.1, (ts - lastTs) / 1000); lastTs = ts;
  if (mode === 'free') {
    fpos = document.body.classList.contains('calm') ? ptr : fpos + (ptr - fpos) * Math.min(1, dtReal * 12);
    if (ptr >= endPtr && endPtr > startPtr && !freeDone) {
      freeDone = true;
      if ($('loop').checked) { loops++; const l = loops; resetRange(); $('fb').textContent = 'Range complete · loop ' + l; }
      else $('fb').textContent = 'Range complete 🎉';
    }
  } else if (running) {
    const lat = latSec();
    let np = pos + dtReal * speed;
    waiting = false;
    if (mode === 'wait' && ptr < endPtr) {
      const s = steps[ptr];
      if (np > s.t) { np = Math.max(pos, s.t); waiting = true; }
    }
    if (mode === 'along') {
      while (ptr < endPtr && steps[ptr].t + 0.35 * speed < np - lat * speed) {
        steps[ptr].notes.forEach(n => { n.state = 2; }); stats.miss++; ptr++;
      }
    }
    while (beatPtr < score.beats.length && score.beats[beatPtr].t <= np) {
      if ($('metro').checked && mode !== 'demo') click(score.beats[beatPtr].strong);
      beatPtr++;
    }
    while (demoPtr < score.notes.length && score.notes[demoPtr].t <= np) {
      const n = score.notes[demoPtr++], rl = role(n);
      const inR = n.t >= startT - 1e-3 && n.t < endT;
      if (mode === 'demo') {
        n.state = 1;
        if (rl !== 'hide' && inR) tone(n.midi, Math.min(2.5, Math.max(0.25, n.d / speed)));
      } else if (rl === 'backing' && inR) tone(n.midi, Math.min(2.5, Math.max(0.25, n.d / speed)));
    }
    pos = np;
    if (pos >= endT && ptr >= endPtr) finish();
  }
  updateKeys(); followScroll();
  for (const fn of [drawLane, drawSheet, drawOverview, updateInfo]) { try { fn(); } catch (e) { if (!frame.warned) { frame.warned = true; console.error(e); } } }
}

