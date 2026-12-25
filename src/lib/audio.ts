// Sound out. Sampled instruments come from smplr (downloaded on first use, then cached);
// until they are ready, or offline, a small built-in synth plays instead.
import { CacheStorage, ElectricPiano, Soundfont, SplendidGrandPiano } from 'smplr';
import { freqOf } from './util';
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
interface Player { start(e: { note: number; velocity?: number; time?: number; duration?: number | null }): (t?: number) => void; ready: Promise<unknown>; output: { volume: number } }
const loaded = new Map<string, { p: Player; ok: boolean }>();
function instrument(id: string): Player | null {
  if (id === 'synth') return null;
  let it = loaded.get(id);
  if (!it) {
    const c = ctx(), storage = 'caches' in globalThis ? CacheStorage('piano-samples') : undefined, opt = { storage };
    const p = (id === 'epiano' ? ElectricPiano(c, { ...opt, instrument: 'CP80' })
      : id === 'organ' ? Soundfont(c, { ...opt, instrument: 'drawbar_organ' })
      : id === 'musicbox' ? Soundfont(c, { ...opt, instrument: 'music_box' })
      : SplendidGrandPiano(c, { ...opt, notesToLoad: { notes: Array.from({ length: 88 }, (_, i) => 21 + i), velocityRange: [70, 90] } })) as unknown as Player;
    const entry: { p: Player; ok: boolean } = { p, ok: false }; it = entry;
    loaded.set(id, entry);
    p.ready.then(() => { entry.ok = true; }, () => { loaded.delete(id); });
  }
  it.p.output.volume = prefs.volume;
  return it.ok ? it.p : null;
}
/** Start downloading the chosen sound (needs a tap first on most phones). */
export const warmUp = () => { instrument(prefs.inst); };

type Stop = () => void;
function synth(m: number, dur: number, when: number): Stop {
  const c = ctx(), t = when, g = c.createGain(), f = freqOf(m), len = Math.max(0.35, dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28 * prefs.volume / 127, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.25); g.connect(c.destination);
  for (const [type, k, a] of [['triangle', 1, 1], ['sine', 2, 0.25]] as [OscillatorType, number, number][]) {
    const o = c.createOscillator(), og = c.createGain();
    o.type = type; o.frequency.value = f * k; og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + len + 0.3);
  }
  return () => g.disconnect();
}
export function tone(m: number, dur = 0.6, vel = 80, delay = 0): Stop {
  const c = ctx(), when = c.currentTime + delay, p = instrument(prefs.inst);
  return p ? p.start({ note: m, velocity: vel, time: when, duration: dur }) : synth(m, dur, when);
}
let phrase: Stop[] = [];
/** Silence the example that is playing. */
export function stopPhrase() { if (!phrase.length) return; phrase.forEach(s => s()); phrase = []; quiet.until = Math.min(quiet.until, performance.now() + 400); }
/** App-played examples: also keeps the mic from hearing them. Returns how long it takes, in seconds. */
export function playPhrase(notes: { midi: number; t: number; d: number }[]): number {
  stopPhrase(); let end = 0;
  notes.forEach(n => { phrase.push(tone(n.midi, n.d, 80, n.t + 0.05)); end = Math.max(end, n.t + n.d); });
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
