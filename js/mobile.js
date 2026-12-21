'use strict';
// ====================================================================
// phone comfort: view mode (falling / sheet), still keyboard, calm mode, fullscreen, keep-awake
// ====================================================================
const PREF_KEY = 'pp_prefs_v1';
const prefs = Object.assign({ view: 'falling', kb: 'fit', kbSize: 'full', orient: 'auto', noRotate: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches },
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
const KB_SIZES = ['full', 'small', 'mini'];
function applyKbSize(k) {
  if (!KB_SIZES.includes(k)) k = 'full';
  prefs.kbSize = k; savePrefs(); document.body.dataset.kb = k; $('kbSize').value = k;
  setBtn('kbBtn', 'size', 'Keys: ' + k);
}

// ---- landscape first: portrait works, but phones get a suggestion to turn sideways
const phonePortrait = matchMedia('(orientation: portrait) and (max-width: 600px) and (pointer: coarse)');
const nativeOrient = () => !!(window.AndroidAudio && window.AndroidAudio.setLandscape);
function showRotateHint() { $('rotateHint').hidden = !phonePortrait.matches || prefs.noRotate; }
function applyOrient(o) {
  prefs.orient = o; savePrefs(); $('orientSel').value = o;
  if (nativeOrient()) window.AndroidAudio.setLandscape(o === 'landscape');
}
function initOrient() {
  $('orientRow').hidden = !nativeOrient();
  $('orientSel').onchange = e => applyOrient(e.target.value);
  applyOrient(prefs.orient);
  $('rotateBtn').hidden = !nativeOrient() && !canFS;               // iPhone: nothing we can do but ask
  $('rotateBtn').onclick = () => { if (nativeOrient()) applyOrient('landscape'); else toggleFS(); };
  $('rotateNo').onclick = () => { prefs.noRotate = true; savePrefs(); showRotateHint(); };
  phonePortrait.addEventListener('change', showRotateHint); showRotateHint();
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
  setBtn('fsBtn', fs ? 'exitfull' : 'full', fs ? 'Exit fullscreen' : 'Fullscreen');
  if (!fs) { try { screen.orientation.unlock(); } catch (e) {} }
  resizeSoon();
}
// canvases follow their boxes (the layout itself is all CSS)
let fitQ = 0;
const resizeSoon = () => { cancelAnimationFrame(fitQ); fitQ = requestAnimationFrame(resizeCanvases); };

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
  $('kbSize').onchange = e => applyKbSize(e.target.value);
  $('kbBtn').onclick = () => applyKbSize(KB_SIZES[(KB_SIZES.indexOf(prefs.kbSize) + 1) % KB_SIZES.length]);
  applyKbSize(prefs.kbSize);
  initOrient();
  // the Android app already uses the whole screen
  if (!canFS || nativeOrient() || matchMedia('(display-mode: fullscreen)').matches) $('fsBtn').hidden = true;
  $('fsBtn').onclick = toggleFS;
  document.addEventListener('fullscreenchange', onFSChange); document.addEventListener('webkitfullscreenchange', onFSChange);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (running || stream)) keepAwake(true); });
  if ('ResizeObserver' in window) {                       // keep canvases sharp when layout changes (rotate, fullscreen, view switch)
    const ro = new ResizeObserver(resizeSoon);
    [lane, sheetCv, ov, $('stageWrap'), $('topPanel'), $('transPanel')].forEach(c => ro.observe(c));
  }
  addEventListener('orientationchange', () => setTimeout(resizeSoon, 250));
}
