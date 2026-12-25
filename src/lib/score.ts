// The score model every other part works on, plus ways to build and cut scores.
import { byT0, GROUP, HIGHEST, LOWEST, lb, parseNote, type Hand } from './util';

export interface Note {
  midi: number;           // sounding pitch (after an octave shift)
  m0: number;             // pitch as written in the file
  t: number; d: number;   // onset and length, seconds
  tr: number;             // track index
  fing: number;           // finger from the file (0 = none)
  f: number;              // finger to use (0 = unknown)
  hand: Hand | '';
  state: 0 | 1 | 2;       // 0 = to play, 1 = hit, 2 = missed
  v?: number;             // loudness in the file, 1-127
  ring?: number;          // how long it sounds with the pedal, seconds
  hold?: number;          // how long the finger stays, when the hand must leave before the note ends (planHand)
}
export type TrackHand = Hand | 'split';
export type TrackMode = 'play' | 'show' | 'hide';
export interface Track { name: string; hand?: TrackHand; auto?: boolean; mode: TrackMode; med?: number }
export interface Measure { t0: number; t1: number; ts?: [number, number] }
export interface Beat { t: number; strong: boolean }
export interface Score {
  title: string; tracks: Track[]; notes: Note[]; measures: Measure[]; beats: Beat[];
  key?: number;           // key signature in fifths, when known
  end: number; lo: number; hi: number; maxD: number;
}
export interface RawNote { midi: number; t: number; d: number; tr: number; fing?: number; v?: number; ring?: number }
export interface RawScore {
  title: string; tracks: { name: string; hand?: TrackHand; auto?: boolean }[]; notes: RawNote[];
  measures: Measure[]; beats: Beat[]; key?: number;
}

/** User setting: the order of two same-instrument tracks decides the hands. */
export const handSettings = { staffOrder: true };

export function finalize(raw: RawScore): Score {
  const src = raw.notes.filter(n => n.midi >= LOWEST && n.midi <= HIGHEST).sort((a, b) => a.t - b.t || a.midi - b.midi);
  const used = new Set(src.map(n => n.tr)), remap: Record<number, number> = {}, tracks: Track[] = [];
  raw.tracks.forEach((t, i) => {
    if (used.has(i)) { remap[i] = tracks.length; tracks.push({ name: t.name, hand: t.hand, auto: t.auto, mode: 'play' }); }
  });
  const notes: Note[] = src.map(n => ({ midi: n.midi, m0: n.midi, t: n.t, d: n.d, tr: remap[n.tr], fing: n.fing || 0, f: 0, hand: '', state: 0, v: n.v, ring: n.ring }));
  const measures = raw.measures.length ? raw.measures : [{ t0: 0, t1: notes.reduce((a, n) => Math.max(a, n.t + n.d), 1) }];
  const sc: Score = {
    title: raw.title, tracks, notes, measures, beats: raw.beats, key: raw.key,
    end: measures[measures.length - 1].t1,
    lo: notes.reduce((a, n) => Math.min(a, n.midi), 127), hi: notes.reduce((a, n) => Math.max(a, n.midi), 0),
    maxD: notes.reduce((a, n) => Math.max(a, n.d), 0),
  };
  resolveHands(sc);
  return sc;
}

/** Guess which hand each track is for (the user can override it per track). */
export function resolveHands(sc: Score) {
  const guessed: Track[] = []; // tracks whose hand came from pitch only (not a name or the file)
  sc.tracks.forEach((t, i) => {
    if (t.hand === 'R' || t.hand === 'L' || t.hand === 'split') return;
    t.auto = true; // not from the file or the user, so it may be guessed again
    t.name = (t.name || '').replace(/\0/g, '').trim();
    const ps = sc.notes.filter(n => n.tr === i).map(n => n.midi).sort((a, b) => a - b);
    const q = (f: number) => ps[Math.min(ps.length - 1, Math.floor(ps.length * f))];
    t.med = q(0.5);
    // LilyPond piano files name voices after their staff: up, upA, downB
    if (/^down(?=[A-Z:]|$)/.test(t.name)) t.hand = 'L';
    else if (/^up(?=[A-Z:]|$)/.test(t.name)) t.hand = 'R';
    else if (/left|\bLH\b|bass|lower/i.test(t.name)) t.hand = 'L';
    else if (/right|\bRH\b|treble|upper/i.test(t.name)) t.hand = 'R';
    else {
      guessed.push(t);
      if (q(0.1) < 57 && q(0.9) > 69) t.hand = 'split';
      else t.hand = q(0.5) < 60 ? 'L' : 'R';
    }
  });
  // Two tracks of the same instrument (or two unnamed ones) are the two staves of a piano part: top one is
  // the right hand, bottom one the left, however high or low they sit. Not applied when the second track is
  // over an octave above the first, which means the file lists them the other way round.
  const [a, b] = sc.tracks;
  if (handSettings.staffOrder && sc.tracks.length === 2 && guessed.length === 2 && b.med! <= a.med! + 12 &&
      (a.name === b.name || sc.tracks.every(t => /^Track \d+$/.test(t.name)))) {
    a.hand = 'R'; b.hand = 'L';
  }
  // Several tracks but nobody on the left: the lowest track is the left hand (a "split" track next to a
  // right-hand track would otherwise dump its high notes on top of that right hand).
  if (sc.tracks.length > 1 && guessed.length && !sc.tracks.some(t => t.hand === 'L')) {
    guessed.reduce((x, y) => (y.med! < x.med! ? y : x)).hand = 'L';
  }
}

const rawTracks = (sc: Score) => sc.tracks.map(t => ({ name: t.name, hand: t.hand, auto: t.auto }));

/** Cut out bars from..to (1-based, inclusive) as a score of its own, e.g. one movement of a sonatina. */
export function sliceBars(sc: Score, from: number, to: number): Score {
  const t0 = sc.measures[from - 1].t0, t1 = sc.measures[Math.min(to, sc.measures.length) - 1].t1;
  const inside = (t: number) => t >= t0 - 1e-6 && t < t1 - 1e-6;
  return finalize({
    title: sc.title, key: sc.key, tracks: rawTracks(sc),
    notes: sc.notes.filter(n => inside(n.t)).map(n => ({ midi: n.m0, t: n.t - t0, d: n.d, tr: n.tr, fing: n.fing, v: n.v, ring: n.ring })),
    measures: sc.measures.slice(from - 1, to).map(m => ({ ...m, t0: m.t0 - t0, t1: m.t1 - t0 })),
    beats: sc.beats.filter(b => inside(b.t)).map(b => ({ t: b.t - t0, strong: b.strong })),
  });
}

export type Level = 'full' | 'light' | 'easy';
/**
 * A thinner arrangement of the same piece. Needs hands already assigned.
 * light: at most two notes per hand. easy: melody on top, one bass note on the beat.
 */
export function simplify(sc: Score, level: Level): Score {
  if (level === 'full') return sc;
  const keep: Note[] = [];
  for (const hand of ['R', 'L'] as Hand[]) {
    const ns = sc.notes.filter(n => n.hand === hand);
    for (let i = 0; i < ns.length;) {
      let j = i; while (j < ns.length && ns[j].t - ns[i].t <= GROUP) j++;
      const g = ns.slice(i, j).sort((a, b) => a.m0 - b.m0); i = j;
      const low = g[0], top = g[g.length - 1];
      if (level === 'light') {
        if (g.length === 1) keep.push(low);
        else if (hand === 'R') keep.push(g[g.length - 2], top);
        else if (top.m0 - low.m0 <= 12) keep.push(low, top);
        else keep.push(low, g.filter(n => n.m0 - low.m0 <= 12).pop()!);
      } else if (hand === 'R') keep.push(top);
      else {
        const k = lb(sc.beats, low.t - 0.06, b => b.t);
        if (!sc.beats.length || (sc.beats[k] && Math.abs(sc.beats[k].t - low.t) <= 0.06)) keep.push(low);
      }
    }
  }
  const uniq = [...new Set(keep)];
  return finalize({
    title: sc.title, key: sc.key,
    tracks: [{ name: 'Right hand', hand: 'R' }, { name: 'Left hand', hand: 'L' }],
    notes: uniq.map(n => ({ midi: n.m0, t: n.t, d: n.d, tr: n.hand === 'L' ? 1 : 0 })),
    measures: sc.measures, beats: sc.beats,
  });
}

/** 8-bar blocks as [first, last] bar indexes. A short pickup joins the first, a leftover under 4 bars the last. */
export function partsOf(measures: Measure[]): [number, number][] {
  const len = (m: Measure) => m.t1 - m.t0, n = measures.length, parts: [number, number][] = [];
  let a = 0, b = n > 1 && len(measures[0]) < 0.75 * len(measures[1]) ? 8 : 7;
  while (b < n - 4) { parts.push([a, b]); a = b + 1; b += 8; }
  parts.push([a, n - 1]);
  return parts;
}
export const barAt = (sc: Score, t: number) => Math.max(0, Math.min(sc.measures.length - 1, lb(sc.measures, t + 1e-6, byT0) - 1));

/** 1 (sparse) .. 10 (dense and jumpy), from note rate, chord size and how far the notes travel. */
export function difficulty(notes: number, seconds: number): number {
  return Math.max(1, Math.min(10, Math.round(notes / Math.max(4, seconds) * 0.95)));
}

// ---------- building scores from text ----------
export interface MusicSpec { title?: string; bpm?: number; ts?: [number, number]; key?: number; R?: string; L?: string; pickup?: number }
const LEN: Record<string, number> = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, t: 1 / 3 };
/**
 * Compact two-hand notation used by lessons, drills and the built-in pieces.
 *   "C4:h E4+G4:q.  r:e  F#4:e/3 | ..."   note[+note], ":" length (w h q e s, t = triplet eighth, "." dotted), "/" fingers
 * A length sticks until the next one. Bar lines and line breaks are only for the reader.
 */
export function music(spec: MusicSpec): Score {
  const bpm = spec.bpm ?? 80, ts = spec.ts ?? [4, 4], q = 60 / bpm;
  const notes: RawNote[] = []; let total = 0;
  (['R', 'L'] as Hand[]).forEach((h, tr) => {
    const src = spec[h]; if (!src) return;
    let pos = 0, len = 1;
    for (const tok of src.split(/[\s|]+/).filter(Boolean)) {
      const m = /^([^:/]+)(?::([whqest])(\.?))?(?:\/([\d,]+))?$/.exec(tok);
      if (!m) throw new Error('Bad token: ' + tok);
      if (m[2]) len = LEN[m[2]] * (m[3] ? 1.5 : 1);
      if (m[1] !== 'r') {
        const f = m[4] ? m[4].split(',').map(Number) : [];
        m[1].split('+').forEach((s, i) => {
          const midi = parseNote(s); if (midi === null) throw new Error('Bad note: ' + s);
          notes.push({ midi, t: pos * q, d: len * q * 0.95, tr, fing: f[i] || 0 });
        });
      }
      pos += len;
    }
    total = Math.max(total, pos);
  });
  if (!notes.length) throw new Error('No notes');
  const barQ = ts[0] * 4 / ts[1], beatQ = ts[1] === 8 && ts[0] % 3 === 0 && ts[0] > 3 ? 1.5 : 4 / ts[1];
  const measures: Measure[] = [], beats: Beat[] = [];
  let p = 0;
  if (spec.pickup) { measures.push({ t0: 0, t1: spec.pickup * q, ts }); for (let b = 0; b < spec.pickup - 1e-6; b += beatQ) beats.push({ t: b * q, strong: false }); p = spec.pickup; }
  for (; p < total - 1e-6; p += barQ) {
    measures.push({ t0: p * q, t1: (p + barQ) * q, ts });
    for (let b = 0; b < barQ - 1e-6; b += beatQ) beats.push({ t: (p + b) * q, strong: b === 0 });
  }
  return finalize({ title: spec.title ?? '', key: spec.key, tracks: [{ name: 'Right hand', hand: 'R' }, { name: 'Left hand', hand: 'L' }], notes, measures, beats });
}
/** Space-separated notes, one quarter each: the "type your own melody" box. */
export function simpleScore(title: string, str: string): Score {
  const arr = str.trim().split(/[\s,|]+/).filter(Boolean).map(t => {
    const n = parseNote(t); if (n === null || n < LOWEST || n > HIGHEST) throw new Error('Bad note: ' + t); return n;
  });
  if (!arr.length) throw new Error('No notes');
  const step = 0.6, measures: Measure[] = [];
  for (let i = 0; i < arr.length; i += 4) measures.push({ t0: i * step, t1: (i + 4) * step, ts: [4, 4] });
  return finalize({
    title, tracks: [{ name: 'Melody' }], measures,
    notes: arr.map((m, i) => ({ midi: m, t: i * step, d: step * 0.9, tr: 0 })),
    beats: arr.map((_, i) => ({ t: i * step, strong: i % 4 === 0 })),
  });
}

// ---------- compact form kept in localStorage (same layout as the first version of the app) ----------
export interface Packed {
  title: string; tracks: string[]; hands?: (TrackHand | null | undefined)[]; notes: number[][];
  measures: number[][]; beats: number[][]; key?: number;
}
export function pack(sc: Score): Packed {
  const r = (x: number) => +x.toFixed(3);
  return {
    title: sc.title, key: sc.key, tracks: sc.tracks.map(t => t.name),
    hands: sc.tracks.map(t => (t.auto ? null : t.hand)), // guesses are made again on load
    notes: sc.notes.map(n => [n.m0, r(n.t), r(n.d), n.tr, n.fing || 0]),
    measures: sc.measures.map(m => [r(m.t0), r(m.t1), ...(m.ts ?? [])]), beats: sc.beats.map(b => [r(b.t), b.strong ? 1 : 0]),
  };
}
export function unpack(p: Packed): Score {
  return finalize({
    title: p.title, key: p.key, tracks: p.tracks.map((name, i) => ({ name, hand: p.hands?.[i] ?? undefined })),
    notes: p.notes.map(a => ({ midi: a[0], t: a[1], d: a[2], tr: a[3], fing: a[4] || 0 })),
    measures: p.measures.map(a => ({ t0: a[0], t1: a[1], ts: a[2] ? [a[2], a[3]] as [number, number] : undefined })),
    beats: p.beats.map(a => ({ t: a[0], strong: !!a[1] })),
  });
}
