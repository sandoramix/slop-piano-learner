'use strict';
// ====================================================================
// keyboard DOM + geometry
// ====================================================================
let kbWhites = 0;
// 'fit' = whole keyboard always visible, never moves. 'zoom'/'follow' = bigger keys on a sideways-scrolling stage.
function applyKbMode() {
  const fit = (typeof prefs === 'undefined' ? 'fit' : prefs.kb) === 'fit';
  $('stageInner').style.minWidth = fit ? '' : (kbWhites * 18) + 'px';
  if (fit) $('stageWrap').scrollLeft = 0;
}
function buildKeyboard() {
  lo = score.lo - (score.lo % 12);                 // down to a C
  hi = score.hi + (11 - score.hi % 12);            // up to a B
  while (hi - lo + 1 < 36) { if (lo >= 33) lo -= 12; if (hi - lo + 1 < 36 && hi <= 96) hi += 12; if (lo < 33 && hi > 96) break; }
  lo = Math.max(21, lo); hi = Math.min(108, hi);
  const kb = $('kb'); kb.innerHTML = ''; keyEls = {}; geom = {};
  let whites = 0; for (let m = lo; m <= hi; m++) if (!IS_BLACK[m % 12]) whites++;
  const w = 1 / whites; let wi = 0;
  kbWhites = whites; applyKbMode();
  const showAll = whites <= 32;
  for (let m = lo; m <= hi; m++) {
    const black = IS_BLACK[m % 12];
    const el = document.createElement('div');
    el.className = 'key ' + (black ? 'b' : 'w');
    const lbl = document.createElement('div'); lbl.className = 'lbl';
    lbl.textContent = black ? '' : (m % 12 === 0 || showAll ? noteName(m) : '');
    el.appendChild(lbl); el._base = lbl.textContent;
    let x, ww;
    if (black) { ww = w * 0.62; x = wi * w - ww / 2; } else { ww = w; x = wi * w; wi++; }
    geom[m] = { x, w: ww, black: !!black };
    el.style.left = (x * 100) + '%'; el.style.width = (ww * 100) + '%';
    el.addEventListener('pointerdown', e => { e.preventDefault(); tone(m, 0.7); inject(m); });
    kb.appendChild(el); keyEls[m] = el;
  }
  keySig = {};
}
function flash(m, cls, ms = 350) {
  const el = keyEls[m]; if (!el) return;
  el.classList.add(cls); clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove(cls), ms);
}
let keySig = {};
let handSig = '';
function updateKeys() {
  const want = {}, lit = [];
  if (mode === 'demo' && running) {
    const sn = score.notes;
    for (let i = lb(sn, pos - score.maxD - 0.01, byT); i < sn.length && sn[i].t <= pos; i++) {
      const n = sn[i]; if (n.t + n.d > pos && role(n) !== 'hide') { want[n.midi] = ['on', score.tracks[n.tr].color, n]; lit.push(n); }
    }
  } else if (ptr < endPtr && steps[ptr]) {
    steps[ptr].notes.forEach(n => { want[n.midi] = ['target', score.tracks[n.tr].color, n]; lit.push(n); });
    if (mode === 'free') for (let k = 1; k <= 4 && ptr + k < endPtr; k++)       // look-ahead, numbered 2..5
      steps[ptr + k].notes.forEach(n => { if (!want[n.midi]) want[n.midi] = ['ahead', score.tracks[n.tr].color, n, k]; });
  }
  for (const m in keyEls) {
    const w = want[m], h = active.has(+m);
    const ftxt = !w ? '' : w[0] === 'ahead' ? String(w[3] + 1) : (w[2].f ? w[2].hand + w[2].f : '');
    const sig = (w ? w[0] + w[1] + ftxt : '') + (h ? 'h' : '');
    if (keySig[m] === sig) continue;
    keySig[m] = sig;
    const el = keyEls[m];
    el.classList.toggle('target', !!w && w[0] === 'target');
    el.classList.toggle('on', !!w && w[0] === 'on');
    el.classList.toggle('ahead', !!w && w[0] === 'ahead');
    el.classList.toggle('heard', h);
    el.firstChild.textContent = ftxt || el._base;
    if (w) el.style.setProperty('--c', w[1]); else el.style.removeProperty('--c');
  }
  const hs = lit.map(n => n.hand + n.f + n.midi + score.tracks[n.tr].color).join();
  if (hs !== handSig) { handSig = hs; lightHands(lit); }
  if (lit.length) {
    let a = Infinity, b = -Infinity;
    lit.forEach(n => { const g = geom[n.midi]; if (g) { a = Math.min(a, g.x); b = Math.max(b, g.x + g.w); } });
    followX = (a + b) / 2;
  }
}
// On narrow screens the keyboard scrolls sideways; keep the keys you need in view
// (pauses for a few seconds after you scroll it yourself).
let followX = null, userScrollUntil = 0;
['touchmove', 'wheel'].forEach(ev => $('stageWrap').addEventListener(ev, () => { userScrollUntil = performance.now() + 4000; }, { passive: true }));
function followScroll() {
  const w = $('stageWrap');
  if (prefs.kb !== 'follow' || followX === null || w.scrollWidth <= w.clientWidth + 2 || performance.now() < userScrollUntil) return;
  const want = Math.max(0, Math.min(w.scrollWidth - w.clientWidth, followX * $('stageInner').clientWidth - w.clientWidth / 2));
  if (Math.abs(want - w.scrollLeft) > 1) w.scrollLeft += (want - w.scrollLeft) * 0.12;
}

