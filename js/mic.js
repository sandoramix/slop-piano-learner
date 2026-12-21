'use strict';
// ====================================================================
// mic analysis (polyphonic via spectrum peaks)
// ====================================================================
let analyser = null, stream = null, fbuf = null, tbuf = null, sr = 44100;
let active = new Set(), activeKeys = new Set(), lastRms = 0, prevCand = new Set();
const gateOf = sens => 0.03 * Math.pow(0.04, (sens - 1) / 99);   // sens 1 -> 0.03 rms, sens 100 -> 0.0012
function showGate() { $('gate').style.left = Math.min(100, gateOf(+$('sens').value) * 600) + '%'; }
const injected = new Map();
function inject(m) { injected.set(m, performance.now() + 260); injectOnset = true; }
let injectOnset = false;

// only listen around the piece's own range (rumble/hum far outside it is ignored)
function detRange() { return [Math.max(lo, score.lo - 7), Math.min(hi, score.hi + 7)]; }
function sizeAnalyser() {
  if (!analyser || !score) return;
  // finer frequency resolution for lower pieces: need ~1.6 FFT bins per semitone at the lowest note
  const target = freqOf(detRange()[0]) * 0.0595 / 1.6;
  let fft = 8192; while (fft < 32768 && sr / fft > target) fft *= 2;
  analyser.fftSize = fft;
  analyser.smoothingTimeConstant = 0;
  fbuf = new Float32Array(analyser.frequencyBinCount);
  tbuf = new Float32Array(analyser.fftSize);
}
let micSrc = null, micStarting = false;
// effective mic delay: none when only a MIDI keyboard is used (no acoustic latency)
const latSec = () => (!stream && typeof midiConnected === 'function' && midiConnected()) ? 0 : (+$('lat').value) / 1000;
const SYSTEM_AUDIO = 'system-audio';
const canShareAudio = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
// capture what the computer is playing (e.g. a Bluetooth piano routed to this PC) via screen/tab share with audio
async function openSystemAudio() {
  const s = await navigator.mediaDevices.getDisplayMedia({
    video: true,                                       // browsers insist on video; dropped right away
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  });
  s.getVideoTracks().forEach(t => t.stop());
  const tracks = s.getAudioTracks();
  if (!tracks.length) { s.getTracks().forEach(t => t.stop()); throw new Error('no audio was shared (tick "Share audio" in the picker)'); }
  return new MediaStream(tracks);
}
// Android app (Tauri shell): the native side records other apps' audio (AudioPlaybackCapture) and pushes 16-bit PCM here
const hasNativeAudio = () => !!(window.AndroidAudio && window.AndroidAudio.available && window.AndroidAudio.available());
const WORKLET_SRC = `class PcmIn extends AudioWorkletProcessor {
  constructor() { super(); this.q = []; this.off = 0; this.n = 0;
    this.port.onmessage = e => { this.q.push(e.data); this.n += e.data.length;
      while (this.n > sampleRate && this.q.length > 1) { this.n -= this.q[0].length - this.off; this.q.shift(); this.off = 0; } }; }
  process(_, outs) { const out = outs[0][0]; let i = 0;
    while (i < out.length && this.q.length) { const b = this.q[0], k = Math.min(out.length - i, b.length - this.off);
      out.set(b.subarray(this.off, this.off + k), i); i += k; this.off += k; this.n -= k;
      if (this.off >= b.length) { this.q.shift(); this.off = 0; } }
    return true; } }
registerProcessor('pcm-in', PcmIn);`;
let workletCtx = null;
const hasNativeMic = () => !!(window.AndroidAudio && window.AndroidAudio.startMic);
async function openNativeAudio(kind) {                   // kind: 'playback' (other apps' audio) or 'mic'
  const c = ctx();
  if (workletCtx !== c) {
    const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'text/javascript' }));
    await c.audioWorklet.addModule(url); URL.revokeObjectURL(url); workletCtx = c;
  }
  const node = new AudioWorkletNode(c, 'pcm-in', { numberOfInputs: 0, outputChannelCount: [1] });
  const dest = c.createMediaStreamDestination(); node.connect(dest);
  const out = dest.stream;
  const cleanup = () => {
    window.__nativeAudio = window.__nativeAudioReady = window.__nativeAudioError = window.__nativeAudioStopped = null;
    try { node.disconnect(); } catch (e) {}
    try { window.AndroidAudio.stop(); } catch (e) {}
  };
  out._cleanup = cleanup;
  window.__nativeAudio = b64 => {
    const bin = atob(b64), n = bin.length >> 1, f = new Float32Array(n);
    for (let i = 0; i < n; i++) { const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); f[i] = (v << 16 >> 16) / 32768; }
    node.port.postMessage(f, [f.buffer]);
  };
  try {
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('no answer from the Android side')), 120000);
      window.__nativeAudioReady = () => { clearTimeout(t); res(); };
      window.__nativeAudioError = m => { clearTimeout(t); rej(new Error(m)); };
      if (kind === 'mic') window.AndroidAudio.startMic(c.sampleRate); else window.AndroidAudio.start(c.sampleRate);
    });
  } catch (e) { cleanup(); throw e; }
  window.__nativeAudioError = m => { if (stream === out) { stopMic(); setStatus('Audio stopped: ' + m, true); showRetry(true); } };
  window.__nativeAudioStopped = () => { if (stream === out) { stopMic(); setStatus('Audio capture stopped', true); showRetry(true); } };
  return out;
}
async function openMicStream() {
  const base = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  const gum = a => navigator.mediaDevices.getUserMedia({ audio: a });
  if (prefs.micId === SYSTEM_AUDIO && hasNativeAudio()) return openNativeAudio('playback');
  if (prefs.micId === SYSTEM_AUDIO && canShareAudio()) return openSystemAudio();
  if (prefs.micId === SYSTEM_AUDIO) prefs.micId = '';
  // Android app: the WebView's own mic permission handling is unreliable, so use the native recorder
  // for the default mic and as a fallback when the browser way fails
  if (hasNativeMic() && !prefs.micId) return openNativeAudio('mic');
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no microphone access in this browser');
    if (prefs.micId) {
      try { return await gum({ ...base, deviceId: { exact: prefs.micId } }); }
      catch (e) { if (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError') throw e; }   // chosen mic is gone: use the default
    }
    return await gum(base);
  } catch (e) {
    if (hasNativeMic()) return openNativeAudio('mic');
    throw e;
  }
}
const retryBtn = () => document.getElementById('retryBtn');
function showRetry(on) { const b = retryBtn(); if (b) b.hidden = !on; }
async function startMic() {
  if (micStarting) return; micStarting = true;
  showRetry(false);
  try {
    stream = await openMicStream();
  } catch (e) {
    micStarting = false;
    const hint = window.isSecureContext === false ? ' (use localhost or https)' : '';
    setStatus('Mic problem: ' + (e.message || e.name) + hint, true); showRetry(true); return;
  }
  micStarting = false;
  const mine = stream, track = mine.getAudioTracks()[0];
  if (track) {
    const used = track.getSettings && track.getSettings().deviceId;
    if (used && prefs.micId && prefs.micId !== SYSTEM_AUDIO && used !== prefs.micId) { prefs.micId = ''; savePrefs(); }
    track.addEventListener('ended', () => { if (stream === mine) { stopMic(); setStatus('Mic disconnected', true); } });
  }
  const c = ctx(); sr = c.sampleRate;
  analyser = c.createAnalyser();
  micSrc = c.createMediaStreamSource(stream); micSrc.connect(analyser);
  sizeAnalyser();
  const sys = prefs.micId === SYSTEM_AUDIO;
  setBtn('micBtn', sys ? 'volume' : 'mic', sys ? 'Listening' : 'Mic on'); $('micBtn').classList.add('on'); keepAwake(true);
  setStatus(sys ? (hasNativeAudio() ? 'Listening to phone audio…' : 'Listening to computer audio…') : 'Listening…');
  listMics();                                         // device names are only revealed once permission is granted
}
function stopMic() {
  if (stream) { stream.getTracks().forEach(t => t.stop()); if (stream._cleanup) stream._cleanup(); }
  if (micSrc) { try { micSrc.disconnect(); } catch (e) {} micSrc = null; }
  stream = null; analyser = null;
  setBtn('micBtn', 'mic', 'Start mic'); $('micBtn').classList.remove('on'); keepAwake(false);
  $('lvl').style.width = '0'; setStatus('Mic off');
}
async function listMics() {
  const sel = $('micSel');
  const canEnum = !!(navigator.mediaDevices && navigator.mediaDevices.enumerateDevices);
  if (!canEnum && !hasNativeAudio()) { sel.disabled = true; return; }
  let devs = [];
  try { if (canEnum) devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'communications'); } catch (e) {}
  sel.innerHTML = '';
  const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); };
  add('', 'Default microphone');
  if (hasNativeAudio()) add(SYSTEM_AUDIO, '🔊 Phone audio (what other apps play)');
  else if (canShareAudio()) add(SYSTEM_AUDIO, '🔊 Computer audio (share a tab or screen)');
  else { add('', '🔊 Computer audio: desktop Chrome/Edge only'); sel.lastChild.disabled = true; }
  devs.forEach((d, i) => { if (d.deviceId && d.deviceId !== 'default') add(d.deviceId, d.label || 'Microphone ' + (i + 1)); });
  sel.value = [...sel.options].some(o => o.value === prefs.micId) ? prefs.micId : '';
}
function pickMic(id) {
  prefs.micId = id; savePrefs();
  if (stream) { stopMic(); startMic(); }              // switch live
}
function setStatus(t, err) { $('status').textContent = t; $('status').classList.toggle('err', !!err); }

function analyse() {
  const now = performance.now();
  let onset = injectOnset; injectOnset = false;
  const act = new Set();
  const micMuted = (mode === 'demo' && running) || now < muteUntil;
  if (analyser && !micMuted) {
    analyser.getFloatTimeDomainData(tbuf);
    let s = 0; const n0 = tbuf.length - 1024;
    for (let i = n0; i < tbuf.length; i++) s += tbuf[i] * tbuf[i];
    const rms = Math.sqrt(s / 1024);
    $('lvl').style.width = Math.min(100, rms * 600) + '%';
    let sf = 0; for (let i = 0; i < tbuf.length; i++) sf += tbuf[i] * tbuf[i];
    const rmsFull = Math.sqrt(sf / tbuf.length);
    const sens = +$('sens').value;
    const gate = gateOf(sens);
    if (rms > gate && rms > lastRms * 1.35 && now > clickMuteUntil) onset = true;
    lastRms = rms;
    if (Math.max(rms, rmsFull) < gate) { prevCand = new Set(); }
    else {
    analyser.getFloatFrequencyData(fbuf);
    const binHz = sr / analyser.fftSize, nb = fbuf.length;
    // noise floor: median over 100..5000 Hz
    const k0 = Math.max(1, Math.floor(100 / binHz)), k1 = Math.min(nb - 1, Math.floor(5000 / binHz));
    const samp = []; for (let k = k0; k < k1; k += 3) samp.push(Math.max(-140, fbuf[k]));
    samp.sort((a, b) => a - b);
    const floor = samp[samp.length >> 1] || -140;
    const thr = 42 - 0.32 * sens;
    const lv = {};
    const [dLo, dHi] = detRange();
    const minF = Math.max(50, 25 * binHz);           // below this, semitones are closer than the FFT can separate
    for (let m = dLo - 2; m <= dHi + 2; m++) {
      const f0 = freqOf(m - 0.35) / binHz, f1 = freqOf(m + 0.35) / binHz;
      let a = Math.max(0, Math.floor(f0)), b = Math.min(nb - 1, Math.ceil(f1)), mx = -200;
      if (b < a) b = a;
      for (let k = a; k <= b; k++) if (fbuf[k] > mx) mx = fbuf[k];
      lv[m] = mx;
    }
    const cand = {};
    for (let m = dLo; m <= dHi; m++) {
      const f = freqOf(m);
      cand[m] = f >= minF && lv[m] > floor + thr && lv[m] > -110 && lv[m] >= lv[m - 1] && lv[m] >= lv[m + 1]
        && (f >= 300 || lv[m] >= Math.max(lv[m - 2], lv[m + 2]) + 2);   // low notes must be a real peak, not a broad rumble hump
    }
    let top = -200;
    for (let m = dLo; m <= dHi; m++) if (cand[m] && lv[m] > top) top = lv[m];
    const now2 = new Set();
    for (let m = dLo; m <= dHi; m++) {
      if (!cand[m]) continue;
      if (lv[m] < top - 30) continue;                           // far quieter than the loudest note = noise
      // probably a harmonic (2nd, 3rd, 4th partial) of a much louder note below
      if ([12, 19, 24].some(d => cand[m - d] && lv[m] < lv[m - d] - 8)) continue;
      now2.add(m);
      if (prevCand.has(m)) act.add(m);                          // must persist 2 frames
    }
    prevCand = now2;
    }
  } else if (analyser) { lastRms = 0; prevCand = new Set(); }
  for (const [m, exp] of injected) { if (exp < now) injected.delete(m); else act.add(m); }
  if (typeof midiNotes === 'function') for (const m of midiNotes(now)) act.add(m);   // MIDI keyboard
  active = act; activeKeys = new Set([...act].map(K));
  if (onset) consumed.clear();
  for (const k of [...consumed]) if (!activeKeys.has(k)) consumed.delete(k);
  $('heard').textContent = act.size ? [...act].slice(0, 6).map(noteName).join(' ') : '–';
  recTick(act, now);
  tryMatch();
}

