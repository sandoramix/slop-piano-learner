// What you play, from any source, as one stream of notes: MIDI keyboard, microphone, on-screen keys,
// computer keyboard. Direct sources report at once; the mic is analysed 25 times a second.
import { ctx, quiet, tone, warmUp } from './audio';
import { WORKLET_SRC } from './pcm-worklet';
import { prefs } from './store.svelte';
import { strike } from './glow';
import { dropOvertones, freqOf, HIGHEST, LOWEST } from './util';

export type Source = 'midi' | 'mic' | 'touch';
type PressFn = (midi: number, src: Source) => void;
type PlayFn = (notes: number[], src: Source) => void;

/** Injected by the Android app (android-overlay/MainActivity.kt). */
export interface AndroidAudio { available(): boolean; start(rate: number): void; startMic?(rate: number): void; stop(): void; setLandscape?(on: boolean): void }
const android = () => (window as any).AndroidAudio as AndroidAudio | undefined;
type NativeHooks = { __nativeAudio: ((b64: string) => void) | null; __nativeAudioReady: (() => void) | null; __nativeAudioError: ((m: string) => void) | null; __nativeAudioStopped: (() => void) | null };
const hooks = window as unknown as NativeHooks;

export const SYSTEM_AUDIO = 'system-audio';
const canShareAudio = () => !!navigator.mediaDevices?.getDisplayMedia;
const hasNativeAudio = () => !!android()?.available?.();
const hasNativeMic = () => !!android()?.startMic;
const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

/** Mic sensitivity 1..100 -> loudness (rms) a sound must pass: .03 down to .0012 */
export const gateOf = (sens: number) => 0.03 * Math.pow(0.04, (sens - 1) / 99);

class Input {
  /** What sounds right now. Plain set for the drawing loop; `heard` is the same for the page. */
  active = new Set<number>();
  /** Direct presses only (no mic): exact and never a false alarm. */
  held = new Set<number>();
  heard = $state.raw<number[]>([]);
  mic = $state<'off' | 'starting' | 'on'>('off');
  micLabel = $state('Microphone');
  level = $state(0);
  error = $state('');
  mics = $state.raw<{ id: string; name: string }[]>([]);
  midi = $state.raw<{ id: string; name: string }[]>([]);
  midiError = $state('');
  midiOn = $state(false);              // access was granted
  lastPlayed = 0;                      // ms, for counting practice time
  presses = 0;                         // since last read, for the notes counter
  /** The mic only listens around what is being practised: rumble far outside is ignored. */
  range: [number, number] = [36, 96];
  /** Set while the app plays a whole piece aloud. */
  deaf = false;

  private pressFns = new Set<PressFn>(); private playFns = new Set<PlayFn>();
  private batch: { notes: Set<number>; ringing: Set<number> } | null = null;
  private tickFns = new Set<(now: number) => void>();
  private taps = new Map<number, number>();                                     // on-screen presses -> release time (Infinity while held)
  private midiHeld = new Map<number, { down: boolean; until: number }>();
  private stream: (MediaStream & { _cleanup?: () => void }) | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private an: AnalyserNode | null = null;
  private fbuf = new Float32Array(0); private tbuf = new Float32Array(0);
  private lastRms = 0; private prevCand = new Set<number>();
  private access: MIDIAccess | null = null;

  constructor() { setInterval(() => this.tick(), 40); }

  onPress(fn: PressFn) { this.pressFns.add(fn); return () => { this.pressFns.delete(fn); }; }
  /** For exercises that must call a note right or wrong. Keys come one by one; the mic gets a moment to
      settle, then reports what is new, without overtones and without notes still ringing. */
  onPlay(fn: PlayFn) { this.playFns.add(fn); return () => { this.playFns.delete(fn); }; }
  onTick(fn: (now: number) => void) { this.tickFns.add(fn); return () => { this.tickFns.delete(fn); }; }
  /** Seconds between playing and the app knowing: only the mic lags. */
  get latency() { return this.stream ? prefs.lat / 1000 : 0; }
  get listening() { return this.mic === 'on' || this.midi.length > 0; }

  private emit(m: number, src: Source) {
    this.lastPlayed = performance.now(); this.presses++; strike(m);
    this.pressFns.forEach(f => f(m, src));
    if (src !== 'mic') this.playFns.forEach(f => f([m], src));
  }

  // ---------- on-screen and computer keys ----------
  press(m: number) {
    if (m < LOWEST || m > HIGHEST) return;
    quiet.until = Math.max(quiet.until, performance.now() + 700); tone(m, 0.9);
    this.taps.set(m, Infinity); this.held.add(m); this.active.add(m);
    this.emit(m, 'touch'); this.tick();
  }
  release(m: number) { if (this.taps.has(m)) this.taps.set(m, performance.now() + 220); }   // a short tail, so chords can be tapped with a mouse

  // ---------- MIDI keyboard ----------
  private onMidi = (e: MIDIMessageEvent) => {
    const d = e.data; if (!d || d.length < 2) return;
    const cmd = d[0] & 0xf0; if ((d[0] & 0x0f) === 9) return;                     // drum channel
    if (cmd === 0x90 && d[2] > 0) {
      const m = d[1]; if (m < LOWEST || m > HIGHEST) return;
      const now = performance.now();
      this.midiHeld.set(m, { down: true, until: now + 150 });                      // very short taps still register
      this.held.add(m); this.active.add(m);
      if (prefs.midiSound) { quiet.until = Math.max(quiet.until, now + 700); tone(m, 1.2, d[2]); }
      this.emit(m, 'midi'); this.tick();
    } else if (cmd === 0x80 || cmd === 0x90) { const o = this.midiHeld.get(d[1]); if (o) o.down = false; }
    else if (cmd === 0xb0 && (d[1] === 123 || d[1] === 120)) this.midiHeld.forEach(o => { o.down = false; });
  };
  private refreshMidi = () => {
    if (!this.access) return;
    const ins = [...this.access.inputs.values()].filter(i => i.state !== 'disconnected');
    const want = ins.some(i => i.id === prefs.midiIn) ? prefs.midiIn : 'all';
    this.midiHeld.clear();
    ins.forEach(i => { i.onmidimessage = want === 'all' || want === i.id ? this.onMidi : null; });
    this.midi = ins.map(i => ({ id: i.id, name: i.name || 'MIDI keyboard' }));
    this.midiError = ins.length ? '' : 'No MIDI keyboard found. Switch it on and plug it in, or pair it over Bluetooth. It appears here by itself.';
  };
  selectMidi(id: string) { prefs.midiIn = id; this.refreshMidi(); }
  async connectMidi() {
    if (!navigator.requestMIDIAccess) {
      this.midiError = /iPhone|iPad|iPod/.test(navigator.userAgent)
        ? 'Browsers on iPhone and iPad cannot read MIDI keyboards. Use the microphone instead.'
        : 'This browser cannot read MIDI keyboards. Use Chrome, Edge or Firefox, or the microphone.';
      return;
    }
    try { this.access = await navigator.requestMIDIAccess({ sysex: false }); }
    catch { this.midiError = 'MIDI access was refused. Allow MIDI devices for this page in the browser, then try again.'; return; }
    this.midiOn = true; this.access.onstatechange = this.refreshMidi; this.refreshMidi();
  }
  /** Reconnect without asking when permission was given on an earlier visit. */
  async init() {
    navigator.mediaDevices?.addEventListener?.('devicechange', () => this.listMics());
    void this.listMics();
    try {
      const p = await navigator.permissions.query({ name: 'midi' as PermissionName });
      if (p.state === 'granted') await this.connectMidi();
    } catch { /* the button still works */ }
  }

  // ---------- microphone ----------
  async listMics() {
    let devs: MediaDeviceInfo[] = [];
    try { devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'communications'); } catch { /* none */ }
    const list = [{ id: '', name: 'Default microphone' }];
    if (hasNativeAudio()) list.push({ id: SYSTEM_AUDIO, name: 'Phone audio (what other apps play)' });
    else if (canShareAudio()) list.push({ id: SYSTEM_AUDIO, name: 'Computer audio (share a tab or screen)' });
    devs.forEach((d, i) => { if (d.deviceId && d.deviceId !== 'default') list.push({ id: d.deviceId, name: d.label || 'Microphone ' + (i + 1) }); });
    this.mics = list;
  }
  selectMic(id: string) { prefs.micId = id; if (this.stream) { this.stopMic(); void this.startMic(); } }
  setRange(lo: number, hi: number) { this.range = [Math.max(LOWEST, lo), Math.min(HIGHEST, hi)]; this.sizeAnalyser(); }
  private sizeAnalyser() {
    if (!this.an) return;
    // finer frequency resolution for lower pieces: about 1.6 FFT bins per semitone at the lowest note
    const target = freqOf(this.range[0]) * 0.0595 / 1.6;
    let fft = 8192; while (fft < 32768 && this.an.context.sampleRate / fft > target) fft *= 2;
    this.an.fftSize = fft; this.an.smoothingTimeConstant = 0;
    this.fbuf = new Float32Array(this.an.frequencyBinCount); this.tbuf = new Float32Array(fft);
  }
  /** What the computer plays (e.g. a Bluetooth piano routed to it), through a tab or screen share with audio. */
  private async openSystemAudio(): Promise<MediaStream> {
    const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: RAW });   // browsers insist on video; dropped right away
    s.getVideoTracks().forEach(t => t.stop());
    const tracks = s.getAudioTracks();
    if (!tracks.length) throw new Error('No audio was shared. Tick “Share audio” in the window that opens.');
    return new MediaStream(tracks);
  }
  /** Android app: the native side records and pushes 16-bit PCM into the page. */
  private async openNative(kind: 'playback' | 'mic'): Promise<MediaStream> {
    const c = ctx(), A = android()!;
    const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'text/javascript' }));
    if (this.workletCtx !== c) { await c.audioWorklet.addModule(url); this.workletCtx = c; }
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(c, 'pcm-in', { numberOfInputs: 0, outputChannelCount: [1] });
    const dest = c.createMediaStreamDestination(); node.connect(dest);
    const out: MediaStream & { _cleanup?: () => void } = dest.stream;
    const cleanup = out._cleanup = () => {
      hooks.__nativeAudio = hooks.__nativeAudioReady = hooks.__nativeAudioError = hooks.__nativeAudioStopped = null;
      node.disconnect(); try { A.stop(); } catch { /* already gone */ }
    };
    hooks.__nativeAudio = b64 => {
      const bin = atob(b64), n = bin.length >> 1, f = new Float32Array(n);
      for (let i = 0; i < n; i++) { const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); f[i] = (v << 16 >> 16) / 32768; }
      node.port.postMessage(f, [f.buffer]);
    };
    try {
      await new Promise<void>((res, rej) => {
        const t = setTimeout(() => rej(new Error('The phone did not answer. Try again.')), 120000);
        hooks.__nativeAudioReady = () => { clearTimeout(t); res(); };
        hooks.__nativeAudioError = m => { clearTimeout(t); rej(new Error(m)); };
        if (kind === 'mic') A.startMic!(c.sampleRate); else A.start(c.sampleRate);
      });
    } catch (e) { cleanup(); throw e; }
    const lost = (m: string) => { if (this.stream === out) { this.stopMic(); this.error = m; } };
    hooks.__nativeAudioError = m => lost('Audio stopped: ' + m);
    hooks.__nativeAudioStopped = () => lost('Audio capture was stopped.');
    return out;
  }
  private workletCtx: AudioContext | null = null;
  private async openStream(): Promise<MediaStream> {
    if (prefs.micId === SYSTEM_AUDIO) {
      if (hasNativeAudio()) return this.openNative('playback');
      if (canShareAudio()) return this.openSystemAudio();
      prefs.micId = '';
    }
    // in the Android app the WebView's own mic handling is unreliable: prefer the native recorder
    if (hasNativeMic() && !prefs.micId) return this.openNative('mic');
    const gum = (a: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ audio: a });
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error(window.isSecureContext ? 'This browser has no microphone access.' : 'Browsers only allow the microphone on https pages or localhost.');
      if (prefs.micId) {
        try { return await gum({ ...RAW, deviceId: { exact: prefs.micId } }); }
        catch (e: any) { if (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError') throw e; }   // that mic is gone: use the default
      }
      return await gum(RAW);
    } catch (e) { if (hasNativeMic()) return this.openNative('mic'); throw e; }
  }
  async startMic() {
    if (this.mic !== 'off') return;
    this.mic = 'starting'; this.error = '';
    let s: MediaStream;
    try { s = await this.openStream(); }
    catch (e: any) {
      this.mic = 'off';
      this.error = e.name === 'NotAllowedError' ? 'Microphone access was refused. Allow it for this page in the browser, then try again.'
        : e.name === 'NotFoundError' ? 'No microphone found. Plug one in, or use a MIDI keyboard.' : e.message || String(e);
      return;
    }
    this.stream = s;
    const track = s.getAudioTracks()[0], used = track?.getSettings?.().deviceId;
    if (used && prefs.micId && prefs.micId !== SYSTEM_AUDIO && used !== prefs.micId) prefs.micId = '';
    track?.addEventListener('ended', () => { if (this.stream === s) { this.stopMic(); this.error = 'The microphone was disconnected.'; } });
    const c = ctx();
    this.an = c.createAnalyser(); this.src = c.createMediaStreamSource(s); this.src.connect(this.an); this.sizeAnalyser();
    this.mic = 'on'; this.micLabel = prefs.micId !== SYSTEM_AUDIO ? 'Microphone' : hasNativeAudio() ? 'Phone audio' : 'Computer audio';
    void this.listMics();              // names are only revealed once permission is granted
  }
  stopMic() {
    this.stream?.getTracks().forEach(t => t.stop()); this.stream?._cleanup?.();
    this.src?.disconnect(); this.src = null; this.stream = null; this.an = null;
    this.mic = 'off'; this.level = 0; this.prevCand.clear();
  }

  // ---------- the tick: merge all sources ----------
  private tick() {
    const now = performance.now(), act = new Set<number>(), direct = new Set<number>();
    for (const [m, until] of this.taps) { if (until < now) this.taps.delete(m); else direct.add(m); }
    for (const [m, o] of this.midiHeld) { if (o.down || o.until > now) direct.add(m); else this.midiHeld.delete(m); }
    direct.forEach(m => act.add(m));
    let onset = false;
    if (this.an) {
      if (this.deaf || now < quiet.until) { this.lastRms = 0; this.prevCand.clear(); }
      else { onset = this.analyse(now); this.micNotes.forEach(m => act.add(m)); }
    }
    const fresh = [...act].filter(m => !direct.has(m) && (onset || !this.active.has(m)));
    const changed = act.size !== this.active.size || [...act].some(m => !this.active.has(m)) || act.size !== this.heard.length;
    if (fresh.length && this.playFns.size) {
      if (!this.batch) {
        const b = this.batch = { notes: new Set<number>(), ringing: this.active };
        setTimeout(() => {
          this.batch = null; const all = dropOvertones([...b.notes].sort((x, y) => x - y)), news = all.filter(m => !b.ringing.has(m));
          this.playFns.forEach(f => f(news.length ? news : all, 'mic'));
        }, 170);
      }
      fresh.forEach(m => this.batch!.notes.add(m));
    }
    this.held = direct; this.active = act;
    if (changed) this.heard = [...act].sort((a, b) => a - b);
    fresh.forEach(m => this.emit(m, 'mic'));
    this.tickFns.forEach(f => f(now));
  }
  private micNotes = new Set<number>();
  /** Polyphonic detection from spectrum peaks. Fills micNotes; true when a new attack was heard. */
  private analyse(now: number): boolean {
    const an = this.an!, { tbuf, fbuf } = this, sr = an.context.sampleRate;
    const out = this.micNotes = new Set<number>();
    an.getFloatTimeDomainData(tbuf);
    let s = 0; for (let i = tbuf.length - 1024; i < tbuf.length; i++) s += tbuf[i] * tbuf[i];
    const rms = Math.sqrt(s / 1024);
    let sf = 0; for (let i = 0; i < tbuf.length; i++) sf += tbuf[i] * tbuf[i];
    const lvl = Math.min(1, rms * 6); if (Math.abs(lvl - this.level) > 0.01) this.level = lvl;
    const gate = gateOf(prefs.sens), onset = rms > gate && rms > this.lastRms * 1.35 && now > quiet.clickUntil;
    this.lastRms = rms;
    if (Math.max(rms, Math.sqrt(sf / tbuf.length)) < gate) { this.prevCand.clear(); return onset; }
    an.getFloatFrequencyData(fbuf);
    const binHz = sr / an.fftSize, nb = fbuf.length;
    // noise floor: median over 100..5000 Hz
    const k0 = Math.max(1, Math.floor(100 / binHz)), k1 = Math.min(nb - 1, Math.floor(5000 / binHz)), samp: number[] = [];
    for (let k = k0; k < k1; k += 3) samp.push(Math.max(-140, fbuf[k]));
    samp.sort((a, b) => a - b);
    const floor = samp[samp.length >> 1] || -140, thr = 42 - 0.32 * prefs.sens, [lo, hi] = this.range;
    const minF = Math.max(50, 25 * binHz);              // below this, semitones are closer than the FFT can separate
    const lv: Record<number, number> = {}, cand: Record<number, boolean> = {};
    for (let m = lo - 2; m <= hi + 2; m++) {
      const a = Math.max(0, Math.floor(freqOf(m - 0.35) / binHz)), b = Math.max(a, Math.min(nb - 1, Math.ceil(freqOf(m + 0.35) / binHz)));
      let mx = -200; for (let k = a; k <= b; k++) if (fbuf[k] > mx) mx = fbuf[k];
      lv[m] = mx;
    }
    let top = -200;
    for (let m = lo; m <= hi; m++) {
      const f = freqOf(m);
      cand[m] = f >= minF && lv[m] > floor + thr && lv[m] > -110 && lv[m] >= lv[m - 1] && lv[m] >= lv[m + 1]
        && (f >= 300 || lv[m] >= Math.max(lv[m - 2], lv[m + 2]) + 2);   // low notes must be a real peak, not a broad rumble hump
      if (cand[m] && lv[m] > top) top = lv[m];
    }
    const next = new Set<number>();
    for (let m = lo; m <= hi; m++) {
      if (!cand[m] || lv[m] < top - 30) continue;                                        // far quieter than the loudest note = noise
      if ([12, 19, 24].some(d => cand[m - d] && lv[m] < lv[m - d] - 8)) continue;        // probably an overtone of a louder note below
      next.add(m);
      if (this.prevCand.has(m)) out.add(m);                                              // must persist for two ticks
    }
    this.prevCand = next;
    return onset;
  }
}
export const input = new Input();

// Computer keyboard as a piano: two rows, starting at the C chosen with the "," and "." keys.
const ROW = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon'];
let base = 60;
export function initTyping() {
  const down = new Map<string, number>();
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]')) return;
    if ((e.target as HTMLElement).matches?.('input:not([type=range],[type=checkbox],[type=radio]), textarea, select')) return;
    if (e.code === 'Comma') base = Math.max(24, base - 12); else if (e.code === 'Period') base = Math.min(84, base + 12);
    const i = ROW.indexOf(e.code); if (i < 0) return;
    down.set(e.code, base + i); input.press(base + i);
  });
  addEventListener('keyup', e => { const m = down.get(e.code); if (m !== undefined) { down.delete(e.code); input.release(m); } });
  addEventListener('blur', () => { down.forEach(m => input.release(m)); down.clear(); });
  addEventListener('pointerdown', warmUp, { once: true });
}
