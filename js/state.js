'use strict';
// ====================================================================
// state
// ====================================================================
let score = null, steps = [], ptr = 0, endPtr = 0;
let lo = 48, hi = 84, geom = {}, keyEls = {};
let rangeA = 0, rangeB = 0, startT = 0, endT = 1;
let pos = 0, running = false, waiting = false, speed = 1, mode = 'wait';
let beatPtr = 0, demoPtr = 0, lastTs = performance.now();
let fpos = 0, freeDone = false, startPtr = 0;      // free mode: animated step position
let stats = { hit: 0, miss: 0, dsum: 0, dn: 0 }, loops = 0;
const consumed = new Set();
const K = m => $('anyOct').checked ? m % 12 : m;

// which hand to practice, and what to do with the other one
let handPick = 'both', otherPick = 'show', octShift = 0;
// role of a note: 'play' (you must play it) | 'show' (dim) | 'hide' | 'backing' (app plays it)
function role(n) {
  const tm = score.tracks[n.tr].mode;
  if (tm === 'hide') return 'hide';
  if (handPick !== 'both' && n.hand !== handPick) return otherPick;
  return tm;
}

