// Sound out. Sampled instruments come from smplr (downloaded on first use, then cached);
// until they are ready, or offline, a small built-in synth plays instead.
import { CacheStorage, ElectricPiano, Soundfont, SplendidGrandPiano } from 'smplr';
import { freqOf } from './util';
import { strike } from './glow';
import { prefs } from './store.svelte';

let actx: AudioContext | null = null;
export function ctx(): AudioContext {
  actx ??= new AudioContext({ latencyHint: 'interactive' });
  if (actx.state !== 'running') void actx.resume();
  return actx;
}
/** The microphone must ignore what the app itself plays: it listens again after these times (ms). */
export const quiet = { until: 0, clickUntil: 0 };

export const INSTRUMENTS = [
  { id: 'piano', name: 'Grand piano' }, { id: 'epiano', name: 'Electric piano' }, { id: 'organ', name: 'Organ' },
  { id: 'musicbox', name: 'Music box' }, { id: 'synth', name: 'Soft synth (works offline)' },
];
// ---------- the room ----------
/** All instruments play into this: a little natural reverberation, and a limiter so that big chords never crackle. */
let out: GainNode | null = null;
function room(): GainNode {
  if (out) return out;
  const c = ctx(), bus = c.createGain(), limit = c.createDynamicsCompressor(), wet = c.createGain(), hall = c.createConvolver(), len = Math.round(c.sampleRate * 1.7);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let low = 0;
    for (let i = Math.round(c.sampleRate * 0.014); i < len; i++) {                   // noise that fades and gets darker, like sound between walls
      const t = i / len; low += ((Math.random() * 2 - 1) - low) * (0.55 - 0.45 * t); d[i] = low * Math.exp(-6.2 * t);
    }
  }
  hall.buffer = ir; wet.gain.value = 0.2; bus.gain.value = 1.5;
  limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 8; limit.attack.value = 0.004; limit.release.value = 0.18;
  bus.connect(limit); bus.connect(hall).connect(wet).connect(limit); limit.connect(c.destination);
  return (out = bus);
}

interface Player { start(e: { note: number; velocity?: number; time?: number; duration?: number | null }): (t?: number) => void; ready: Promise<unknown>; output: { volume: number } }
const loaded = new Map<string, { p: Player; ok: boolean }>();
const every = (step: number) => Array.from({ length: Math.ceil(88 / step) }, (_, i) => 21 + i * step);
/** A grand piano recorded at several strengths. The clear, medium one has every key; soft and strong playing get their
 *  own recordings for every third key, which keeps the download near 13 MB. */
const GRAND: Record<string, { notes: number[]; velocityRange: [number, number] }> = {
  piano: { notes: every(1), velocityRange: [86, 99] }, 'piano-soft': { notes: every(3), velocityRange: [42, 66] }, 'piano-strong': { notes: every(3), velocityRange: [102, 126] },
};
function instrument(id: string): Player | null {
  if (id === 'synth') return null;
  let it = loaded.get(id);
  if (!it) {
    const c = ctx(), storage = 'caches' in globalThis ? CacheStorage('piano-samples') : undefined, opt = { storage, destination: room() };
    const p = (id === 'epiano' ? ElectricPiano(c, { ...opt, instrument: 'CP80' })
      : id === 'organ' ? Soundfont(c, { ...opt, instrument: 'drawbar_organ' })
      : id === 'musicbox' ? Soundfont(c, { ...opt, instrument: 'music_box' })
      : SplendidGrandPiano(c, { ...opt, decayTime: 0.7, notesToLoad: GRAND[id] ?? GRAND.piano })) as unknown as Player;
    const entry: { p: Player; ok: boolean } = { p, ok: false }; it = entry;
    loaded.set(id, entry);
    p.ready.then(() => { entry.ok = true; if (id === 'piano' && !(navigator as any).connection?.saveData) { instrument('piano-soft'); instrument('piano-strong'); } }, () => { loaded.delete(id); });
  }
  it.p.output.volume = prefs.volume;
  return it.ok ? it.p : null;
}/** Start downloading the chosen sound (needs a tap first on most phones). */
export const warmUp = () => { instrument(prefs.inst); };

type Stop = () => void;
function synth(m: number, dur: number, when: number): Stop {
  const c = ctx(), t = when, g = c.createGain(), f = freqOf(m), len = Math.max(0.35, dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2 * prefs.volume / 127, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.25); g.connect(room());
  for (const [type, k, a] of [['triangle', 1, 1], ['sine', 2, 0.25]] as [OscillatorType, number, number][]) {
    const o = c.createOscillator(), og = c.createGain();
    o.type = type; o.frequency.value = f * k; og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + len + 0.3);
  }
  return () => g.disconnect();
}
/** How hard to play a note: as in the file, or else the melody a little stronger than the accompaniment. */
export const touch = (n: { v?: number; hand?: string }) => (n.v ? Math.min(118, Math.max(48, n.v)) : n.hand === 'L' ? 80 : 96);
export function tone(m: number, dur = 0.6, vel = 92, delay = 0): Stop {
  const dark = strike(m, vel, delay), stop = sound(m, dur, vel, delay);
  return () => { dark(); stop(); };
}
function sound(m: number, dur: number, vel: number, delay: number): Stop {
  const c = ctx(), when = c.currentTime + delay, main = instrument(prefs.inst); if (!main) return synth(m, dur, when);
  if (prefs.inst !== 'piano') return main.start({ note: m, velocity: vel, time: when, duration: dur });
  const layer = vel < 72 ? 'piano-soft' : vel > 106 ? 'piano-strong' : 'piano', p = loaded.get(layer)?.ok ? (instrument(layer) ?? main) : main;
  // the medium recording also stands in while the others load, and covers what lies between
  const [lo, hi] = p === main ? [85, 100] : layer === 'piano-soft' ? [48, 66] : [102, 120];
  return p.start({ note: m, velocity: Math.min(hi, Math.max(lo, vel + Math.round(Math.random() * 4 - 2))), time: when, duration: dur });
}let phrase: Stop[] = [];
/** Silence the example that is playing. */
export function stopPhrase() { if (!phrase.length) return; phrase.forEach(s => s()); phrase = []; quiet.until = Math.min(quiet.until, performance.now() + 400); }
/** App-played examples: also keeps the mic from hearing them. Returns how long it takes, in seconds. */
export function playPhrase(notes: { midi: number; t: number; d: number; v?: number; ring?: number; hand?: string }[]): number {
  stopPhrase(); let end = 0;
  notes.forEach(n => { phrase.push(tone(n.midi, n.ring ?? n.d, touch(n), n.t + 0.05)); end = Math.max(end, n.t + n.d); });
  quiet.until = Math.max(quiet.until, performance.now() + (end + 0.5) * 1000);
  return end;
}
export function click(strong: boolean, delay = 0) {
  const c = ctx(), t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.frequency.value = strong ? 2600 : 2000; g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.05);
  quiet.clickUntil = performance.now() + delay * 1000 + 120;
}
