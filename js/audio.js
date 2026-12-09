'use strict';
// ====================================================================
// audio out
// ====================================================================
let actx = null, clickMuteUntil = 0, muteUntil = 0;
function ctx() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
// Real piano = Salamander Grand Piano samples (via the Tone.js demo host), loaded on demand
// and pitch-shifted from the nearest sample. Falls back to the synth if offline.
const SAMPLE_BASE = 'https://tonejs.github.io/audio/salamander/';
const sampleBuf = {};                                   // sample midi -> AudioBuffer | 'loading' | 'fail'
const sampleFor = m => 21 + 3 * Math.round((m - 21) / 3);
function loadSample(s) {
  if (sampleBuf[s]) return;
  sampleBuf[s] = 'loading';
  const nm = { 9: 'A', 0: 'C', 3: 'Ds', 6: 'Fs' }[s % 12] + (Math.floor(s / 12) - 1);
  fetch(SAMPLE_BASE + nm + '.mp3').then(r => { if (!r.ok) throw new Error('http'); return r.arrayBuffer(); })
    .then(b => ctx().decodeAudioData(b)).then(buf => { sampleBuf[s] = buf; })
    .catch(() => { sampleBuf[s] = 'fail'; });
}
function preloadSamples() {
  if (!score || $('inst').value !== 'piano') return;
  for (let m = lo; m <= hi; m++) loadSample(sampleFor(m));
}
function playSample(m, dur) {
  const s = sampleFor(m), buf = sampleBuf[s];
  if (!(buf instanceof AudioBuffer)) { loadSample(s); return false; }
  const c = ctx(), t = c.currentTime, src = c.createBufferSource(), g = c.createGain();
  src.buffer = buf; src.playbackRate.value = Math.pow(2, (m - s) / 12);
  const hold = Math.max(0.25, dur);
  g.gain.setValueAtTime(0.9, t); g.gain.setValueAtTime(0.9, t + hold);
  g.gain.linearRampToValueAtTime(0.0001, t + hold + 0.4);
  src.connect(g).connect(c.destination); src.start(t); src.stop(t + hold + 0.45);
  return true;
}
function tone(m, dur = 0.6) {
  const c = ctx(), t = c.currentTime, inst = $('inst').value, f = freqOf(m);
  if (inst === 'piano' && playSample(m, dur)) return;
  const g = c.createGain(); g.connect(c.destination);
  const osc = (type, freq, gain, end) => {
    const o = c.createOscillator(), og = c.createGain();
    o.type = type; o.frequency.value = freq; og.gain.value = gain;
    o.connect(og).connect(g); o.start(t); o.stop(t + end); return o;
  };
  if (inst === 'organ') {
    const hold = Math.max(0.2, dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.02);
    g.gain.setValueAtTime(0.2, t + hold); g.gain.linearRampToValueAtTime(0.0001, t + hold + 0.12);
    [[1, 0.6], [2, 0.35], [3, 0.2], [4, 0.12]].forEach(([k, a]) => osc('sine', f * k, a, hold + 0.2));
  } else if (inst === 'epiano') {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
    const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain();
    car.type = 'sine'; car.frequency.value = f; mod.type = 'sine'; mod.frequency.value = f;
    mg.gain.setValueAtTime(f * 1.8, t); mg.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.9);
    mod.connect(mg).connect(car.frequency); car.connect(g);
    car.start(t); mod.start(t); car.stop(t + 1.9); mod.stop(t + 1.9);
  } else if (inst === 'musicbox') {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    osc('sine', f * 2, 1, 1.7); osc('sine', f * 5.9, 0.25, 1.7);
  } else {                                              // soft synth (also piano fallback)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.3, dur));
    osc('triangle', f, 1, dur + 0.1); osc('sine', f * 2, 0.25, dur + 0.1);
  }
}
function click(strong) {
  const c = ctx(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.frequency.value = strong ? 2600 : 2000; g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.05);
  clickMuteUntil = performance.now() + 120;
}

