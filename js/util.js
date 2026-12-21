'use strict';
// ====================================================================
// constants / helpers
// ====================================================================
const NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const IS_BLACK = [0,1,0,1,0,0,1,0,1,0,1,0];
const PALETTE = ['#4da3ff','#ffb84d','#b58cff','#3ddc84','#ff6fa8','#4fd6d6','#e0e060','#ff8a5c'];
const PPS = 150;      // lane pixels per song-second
const LEAD = 2;       // lead-in seconds before range start
const GROUP = 0.035;  // notes within this many seconds form one chord/step
const $ = id => document.getElementById(id);
const noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const freqOf = m => 440 * Math.pow(2, (m - 69) / 12);
const txt = el => el ? el.textContent.trim() : '';
const kids = (el, nm) => [...el.children].filter(c => c.nodeName === nm);
const kid = (el, nm) => [...el.children].find(c => c.nodeName === nm) || null;
function lb(arr, t, get) {            // first index with get(arr[i]) >= t
  let a = 0, b = arr.length;
  while (a < b) { const m = (a + b) >> 1; if (get(arr[m]) < t) a = m + 1; else b = m; }
  return a;
}
const byT = x => x.t, byT0 = x => x.t0;
// icon button: swap the icon and the label (the label is hidden on small screens, so keep aria-label in step)
function setBtn(id, icon, text) {
  const b = $(id);
  b.querySelector('use').setAttribute('href', '#i-' + icon);
  b.querySelector('.txt').textContent = text;
  b.setAttribute('aria-label', text);
}

