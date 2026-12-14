'use strict';
// ====================================================================
// phone comfort: view mode (falling / sheet), still keyboard, calm mode, fullscreen, keep-awake
// ====================================================================
const PREF_KEY = 'pp_prefs_v1';
const prefs = Object.assign({ view: 'falling', kb: 'fit', calm: matchMedia('(prefers-reduced-motion: reduce)').matches },
  (() => { try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); } catch (e) { return {}; } })());
const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} };

function applyView(v) {
  prefs.view = v; document.body.dataset.view = v; savePrefs();
  const r = document.querySelector('input[name=view][value=' + v + ']'); if (r) r.checked = true;
  if (typeof resizeCanvases === 'function') requestAnimationFrame(resizeCanvases);
}
function applyKb(k) {
  prefs.kb = k; savePrefs(); $('kbMode').value = k;
  applyKbMode(); if (typeof resizeCanvases === 'function') requestAnimationFrame(resizeCanvases);
}
function applyCalm(c) { prefs.calm = c; savePrefs(); document.body.classList.toggle('calm', c); $('calm').checked = c; }

// ---- fullscreen (Android Chrome; iPhone has no fullscreen API, so the button hides there)
const fsRoot = document.documentElement;
const canFS = !!(fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen);
async function toggleFS() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      await (fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen).call(fsRoot, { navigationUI: 'hide' });
      try { await screen.orientation.lock('landscape'); } catch (e) { /* not supported: stay as is */ }
    }
  } catch (e) { setStatus('Fullscreen not available here', true); }
}
function onFSChange() {
  const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
  document.body.classList.toggle('fs', fs);
  document.querySelector('#fsBtn .fsIcon').textContent = fs ? '✕' : '⛶'; document.querySelector('#fsBtn .fsTxt').textContent = fs ? ' Exit fullscreen' : ' Fullscreen';
  if (!fs) { try { screen.orientation.unlock(); } catch (e) {} }
  fitStageSoon();
}
// Phone held sideways: the stage takes exactly the screen height that is left under the controls.
const landscapeShort = matchMedia('(max-height: 520px) and (orientation: landscape)');
function fitStage() {
  const w = $('stageWrap');
  if (!landscapeShort.matches) { w.style.height = ''; resizeCanvases(); return; }
  const top = w.getBoundingClientRect().top + scrollY;
  w.style.height = Math.max(150, Math.floor(innerHeight - top - 6)) + 'px';
  resizeCanvases();
}
let fitQ = 0;
const fitStageSoon = () => { cancelAnimationFrame(fitQ); fitQ = requestAnimationFrame(fitStage); };

// ---- screen stays on while practising
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock && !stream && !(typeof midiConnected === 'function' && midiConnected())) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}

function initMobile() {
  document.querySelectorAll('input[name=view]').forEach(r => { r.onchange = () => applyView(r.value); });
  $('kbMode').onchange = e => applyKb(e.target.value);
  $('calm').onchange = e => applyCalm(e.target.checked);
  applyView(prefs.view); applyKb(prefs.kb); applyCalm(prefs.calm);
  if (!canFS || matchMedia('(display-mode: fullscreen)').matches) $('fsBtn').hidden = true;
  $('fsBtn').onclick = toggleFS;
  document.addEventListener('fullscreenchange', onFSChange); document.addEventListener('webkitfullscreenchange', onFSChange);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (running || stream)) keepAwake(true); });
  if ('ResizeObserver' in window) {                       // keep canvases sharp when layout changes (rotate, fullscreen, view switch)
    let q = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(q); q = requestAnimationFrame(() => { fitStage(); resizeCanvases(); }); });
    [lane, sheetCv, ov].forEach(c => ro.observe(c));
    [$('topPanel'), $('transPanel')].forEach(c => ro.observe(c));
  }
  addEventListener('resize', fitStageSoon); addEventListener('orientationchange', () => setTimeout(fitStageSoon, 250));
  $('moreBtn').addEventListener('click', fitStageSoon); fitStageSoon();
}