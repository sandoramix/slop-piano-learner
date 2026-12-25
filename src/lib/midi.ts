// MIDI files in and out (parsing and writing by @tonejs/midi).
import * as ToneMidi from '@tonejs/midi';
import { finalize, type Beat, type Measure, type RawNote, type Score } from './score';

// the package is CommonJS: depending on the bundler the class is a named or a default export
const Midi = (ToneMidi as any).Midi ?? (ToneMidi as any).default.Midi as typeof ToneMidi.Midi;

const FIFTHS: Record<string, number> = { Cb: -7, Gb: -6, Db: -5, Ab: -4, Eb: -3, Bb: -2, F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7 };

export function parseMIDI(u8: Uint8Array): Score {
  if (String.fromCharCode(...u8.subarray(0, 4)) !== 'MThd') throw new Error('Not a MIDI file');
  const mid = new Midi(u8) as ToneMidi.Midi, h = mid.header;
  const tracks: { name: string }[] = [], notes: RawNote[] = []; let endTick = 0;
  mid.tracks.forEach((tr, i) => {
    if (!tr.notes.length || tr.channel === 9) return;
    const idx = tracks.length;
    tracks.push({ name: (tr.name || '').replace(/\0/g, '').trim() || 'Track ' + (i + 1) });
    const pedal = (tr.controlChanges[64] ?? []).map(c => ({ t: c.time, down: c.value >= 0.5 }));
    const vel = new Set(tr.notes.map(n => n.velocity)).size > 1;                 // one loudness for everything says nothing
    const ring = (end: number) => { let down = false; for (const p of pedal) { if (p.t <= end) down = p.down; else if (down && !p.down) return p.t; } return end; };
    tr.notes.forEach(n => {
      notes.push({ midi: n.midi, t: n.time, d: Math.max(0.06, n.duration), tr: idx, v: vel ? Math.round(n.velocity * 127) : undefined, ring: pedal.length ? Math.max(0.06, ring(n.time + n.duration) - n.time) : undefined });
      endTick = Math.max(endTick, n.ticks + n.durationTicks);
    });
  });
  const sigs = h.timeSignatures.slice().sort((a, b) => a.ticks - b.ticks);
  const measures: Measure[] = [], beats: Beat[] = [];
  for (let tick = 0, guard = 0; (tick < endTick || !measures.length) && guard < 5000; guard++) {
    let sg = [4, 4];
    for (const s of sigs) if (s.ticks <= tick) sg = s.timeSignature;
    const [num, den] = sg, mt = num * 4 / den * h.ppq;
    const bq = (den === 8 && num % 3 === 0 && num > 3 ? 1.5 : 4 / den) * h.ppq;
    measures.push({ t0: h.ticksToSeconds(tick), t1: h.ticksToSeconds(tick + mt), ts: [num, den] });
    for (let j = 0; j * bq < mt - 1e-6; j++) beats.push({ t: h.ticksToSeconds(tick + j * bq), strong: j === 0 });
    tick += mt;
  }
  // a file that says C major usually just never set a key, so only trust other signatures
  const ks = h.keySignatures[0], key = ks && ks.scale === 'major' ? FIFTHS[ks.key] : undefined;
  return finalize({ title: '', tracks, notes, measures, beats, key: key || undefined });
}

export function writeMIDI(notes: { midi: number; t: number; d: number }[]): Uint8Array {
  const mid = new Midi() as ToneMidi.Midi;
  mid.header.setTempo(120);
  const tr = mid.addTrack();
  notes.forEach(n => tr.addNote({ midi: n.midi, time: n.t, duration: n.d, velocity: 0.63 }));
  return mid.toArray();
}
