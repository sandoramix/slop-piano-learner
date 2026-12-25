// Practice material made on the spot: scales, arpeggios, cadences, sight-reading pieces, rhythms, chord drills.
import { music, type Score } from './score';
import { clamp, noteName, pick, type Hand } from './util';

export const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];   // by pitch class
export const MINOR_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const MAJ_FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
export const fifthsOf = (pc: number, minor: boolean) => (minor ? [-3, 4, -1, -6, 1, -4, 3, -2, 5, 0, -5, 2][pc] : MAJ_FIFTHS[pc]);

export type ScaleType = 'five' | 'major' | 'minor' | 'arp' | 'arpm' | 'chromatic';
export const SCALE_TYPES: { id: ScaleType; name: string }[] = [
  { id: 'five', name: 'Five fingers' }, { id: 'major', name: 'Major scale' }, { id: 'minor', name: 'Harmonic minor scale' },
  { id: 'arp', name: 'Major arpeggio' }, { id: 'arpm', name: 'Minor arpeggio' }, { id: 'chromatic', name: 'Chromatic scale' },
];
const STEPS: Record<ScaleType, number[]> = {
  five: [0, 2, 4, 5, 7], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 11], arp: [0, 4, 7], arpm: [0, 3, 7],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
// Standard fingerings, one octave upward: seven fingers (the first is what the root gets between octaves),
// then the finger that starts the scale and the one that ends it.
type Fing = [string, number, number];
const W_R: Fing = ['1231234', 1, 5], W_L: Fing = ['1432132', 5, 1];
const fixed = (s: string): Fing => [s, +s[0], +s[0]];
const MAJOR: [Fing, Fing][] = [
  [W_R, W_L], [fixed('2312341'), fixed('3214321')], [W_R, W_L], [fixed('3123412'), fixed('3214321')], [W_R, W_L],
  [['1234123', 1, 4], W_L], [fixed('2341231'), fixed('4321321')], [W_R, W_L], [fixed('3412312'), fixed('3214321')], [W_R, W_L],
  [fixed('4123123'), fixed('3214321')], [W_R, ['1321432', 4, 1]],
];
const MINOR: [Fing, Fing][] = [
  [W_R, W_L], [fixed('3412312'), fixed('3214321')], [W_R, W_L], [fixed('3123412'), fixed('2143213')], [W_R, W_L],
  [['1234123', 1, 4], W_L], [fixed('3412312'), fixed('4321321')], [W_R, W_L], [fixed('3412312'), fixed('3214321')], [W_R, W_L],
  [fixed('4123123'), fixed('2132143')], [W_R, ['1321432', 4, 1]],
];
/** Fingers for each note going up; 0 = let the app work it out. */
function scaleFingers(type: ScaleType, pc: number, hand: Hand, count: number): number[] {
  if (type === 'five') return hand === 'R' ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1];
  const blackRoot = [1, 3, 6, 8, 10].includes(pc);
  if (type === 'arp' || type === 'arpm') {
    if (blackRoot) return Array(count).fill(0);
    const third = [1, 3, 6, 8, 10].includes((pc + (type === 'arp' ? 4 : 3)) % 12) ? 3 : 4;   // left hand: 3 on a black third
    return Array.from({ length: count }, (_, i) => hand === 'R' ? (i === count - 1 ? 5 : (i % 3) + 1) : i === 0 ? 5 : [1, third, 2][i % 3]);
  }
  if (type === 'chromatic') {        // 3 on black keys, 1 on white, 2 where two whites meet
    return Array.from({ length: count }, (_, i) => {
      const p = (pc + i) % 12;
      return [1, 3, 6, 8, 10].includes(p) ? 3 : hand === 'R' ? (p === 5 || p === 0 ? 2 : 1) : (p === 4 || p === 11 ? 2 : 1);
    });
  }
  const [pat, first, last] = (type === 'major' ? MAJOR : MINOR)[pc][hand === 'R' ? 0 : 1];
  // the pattern's opening finger only differs at the very start: rebuild that first octave where it matters (left hand 5 4 3 2 1)
  const start = hand === 'L' && pat === W_L[0] ? '5432132' : hand === 'L' && pat === '1321432' ? '4321432' : first + pat.slice(1);
  return Array.from({ length: count }, (_, i) => i === count - 1 ? last : +(i < 7 ? start[i] : pat[i % 7]));
}

export interface ScaleOpts { type: ScaleType; pc: number; hands: Hand | 'both'; octaves: number; contrary?: boolean; bpm: number }
export function scaleScore(o: ScaleOpts): Score {
  const st = STEPS[o.type], oct = o.type === 'five' ? 1 : o.octaves;
  const up: number[] = [];
  if (o.type === 'five') up.push(...st); else { for (let k = 0; k < oct; k++) up.push(...st.map(s => s + 12 * k)); up.push(12 * oct); }
  const minor = o.type === 'minor' || o.type === 'arpm', per = o.type === 'five' ? 'q' : 'e';
  const line = (hand: Hand): string => {
    const f = scaleFingers(o.type, o.pc, hand, up.length);
    let root = (hand === 'R' ? 60 : o.contrary ? 60 : 48) + o.pc;
    if (hand === 'L' && o.contrary) root -= 12 * (oct - 1) + 12;
    if (hand === 'R' && root > 67 && oct > 2) root -= 12;
    const idx = [...up.keys()], down = idx.slice(0, -1).reverse();
    const path = hand === 'L' && o.contrary ? idx.slice().reverse().concat(idx.slice(1)) : idx.concat(down);
    const toks = path.map((i, k) => `${noteName(root + up[i])}${k === 0 ? ':' + per : ''}${f[i] ? '/' + f[i] : ''}`);
    // let the last note ring to the end of its bar
    const unit = per === 'q' ? 1 : 0.5, used = (path.length - 1) * unit, rest = 4 - (used % 4 || 0);
    const len = rest >= 4 ? 'w' : rest >= 3 ? 'h.' : rest >= 2 ? 'h' : rest >= 1.5 ? 'q.' : rest >= 1 ? 'q' : 'e';
    toks[toks.length - 1] = toks[toks.length - 1].replace(/(:\w)?(\/|$)/, `:${len}$2`);
    return toks.join(' ');
  };
  const name = (minor ? MINOR_KEYS : KEYS)[o.pc], t = SCALE_TYPES.find(s => s.id === o.type)!.name;
  return music({
    title: `{${name}} ${t.toLowerCase()}`, bpm: o.bpm, key: o.type === 'chromatic' ? 0 : fifthsOf(o.pc, minor),
    R: o.hands !== 'L' ? line('R') : undefined, L: o.hands !== 'R' ? line('L') : undefined,
  });
}

// ---------- chords ----------
export const CHORD_TYPES = {
  major: { name: 'major', sym: '', iv: [0, 4, 7] }, minor: { name: 'minor', sym: 'm', iv: [0, 3, 7] },
  dim: { name: 'diminished', sym: 'dim', iv: [0, 3, 6] }, aug: { name: 'augmented', sym: 'aug', iv: [0, 4, 8] },
  sus4: { name: 'suspended 4th', sym: 'sus4', iv: [0, 5, 7] },
  dom7: { name: 'dominant 7th', sym: '7', iv: [0, 4, 7, 10] }, maj7: { name: 'major 7th', sym: 'maj7', iv: [0, 4, 7, 11] }, min7: { name: 'minor 7th', sym: 'm7', iv: [0, 3, 7, 10] },
} as const;
export type ChordType = keyof typeof CHORD_TYPES;
/** Close-position chord with the given inversion, lowest note at or above `from`. */
export function chordNotes(pc: number, type: ChordType, inv = 0, from = 55): number[] {
  const iv = CHORD_TYPES[type].iv, order = [...iv.slice(inv), ...iv.slice(0, inv).map(i => i + 12)];
  let low = pc + order[0]; while (low < from) low += 12; while (low - 12 >= from) low -= 12;
  return order.map(i => low + i - order[0]);
}
export const chordName = (pc: number, type: ChordType) => (type === 'minor' || type === 'min7' || type === 'dim' ? MINOR_KEYS : KEYS)[pc] + CHORD_TYPES[type].sym;
/** Usual fingers for a close chord, low to high. */
export const chordFingers = (n: number, inv: number, hand: Hand): number[] => {
  if (n === 4) return hand === 'R' ? [1, 2, 3, 5] : [5, 3, 2, 1];
  if (hand === 'R') return inv === 1 ? [1, 2, 5] : [1, 3, 5];
  return inv === 2 ? [5, 2, 1] : [5, 3, 1];
};

export const PROGRESSIONS = [
  { id: 'pop', name: 'I V vi IV', about: 'Hundreds of pop songs', deg: [0, 4, 5, 3] },
  { id: 'cadence', name: 'I IV V I', about: 'The basic cadence', deg: [0, 3, 4, 0] },
  { id: 'fifties', name: 'I vi IV V', about: 'Fifties ballads', deg: [0, 5, 3, 4] },
  { id: 'sad', name: 'vi IV I V', about: 'Film and pop ballads', deg: [5, 3, 0, 4] },
  { id: 'jazz', name: 'ii V I', about: 'The core of jazz', deg: [1, 4, 0, 0] },
];
const MAJ = STEPS.major;
const DEG_TYPE: ChordType[] = ['major', 'minor', 'minor', 'major', 'major', 'minor', 'dim'];
/** A progression with each chord in the inversion nearest to the one before, bass note in the left hand. */
export function progressionScore(id: string, pc: number, pattern: 'block' | 'broken', bpm: number): Score {
  const p = PROGRESSIONS.find(x => x.id === id)!; let prev: number[] | null = null; const R: string[] = [], L: string[] = [];
  for (let round = 0; round < 2; round++) for (const d of p.deg) {
    const root = (pc + MAJ[d]) % 12, type = DEG_TYPE[d];
    const options = [0, 1, 2].flatMap(inv => [55, 60].map(from => ({ inv, n: chordNotes(root, type, inv, from) })));
    const target: number[] = prev ?? chordNotes(pc, 'major', 0, 60);
    const best = options.reduce((a, b) => (dist(b.n, target) < dist(a.n, target) ? b : a));
    prev = best.n;
    const f = chordFingers(3, best.inv, 'R');
    if (pattern === 'block') R.push(`${best.n.map(noteName).join('+')}:h/${f.join(',')} ${best.n.map(noteName).join('+')}/${f.join(',')} |`);
    else R.push([0, 1, 2, 1, 0, 1, 2, 1].map((i, k) => `${noteName(best.n[i])}${k ? '' : ':e'}/${f[i]}`).join(' ') + ' |');
    let b = 36 + root; if (b < 40) b += 12;
    L.push(`${noteName(b)}:w |`);
  }
  return music({ title: `${p.name} in {${KEYS[pc]}}`, bpm, key: MAJ_FIFTHS[pc], R: R.join(' '), L: L.join(' ') });
}
const dist = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0);

// ---------- sight reading ----------
export const SIGHT_LEVELS = [
  'Right hand, five notes, steps', 'Left hand, five notes, steps', 'Steps and skips, one hand at a time', 'Hands together, long bass notes',
  'Eighth notes, G and F positions', 'Moving bass, one sharp or flat', 'Dotted rhythms, a full octave', 'Chords in the left hand',
  'Three sharps or flats, off-beat rhythm', 'Broken chords and sixteenths',
];
const RHYTHMS: string[][] = [
  ['q q q q', 'h h', 'q q h', 'h q q'],                              // 0
  ['e e q q q', 'q q e e q', 'e e e e h', 'q e e h', 'q q h'],       // 1
  ['q. e h', 'q. e q q', 'e e q q. e', 'h q. e'],                    // 2
  ['e q e q q', 'q. e e q e', 'e q e h', 'q e e e q e'],             // 3
  ['s s s s q e e q', 'e s s q q q', 'q s s s s h', 'e e s s s s q q'], // 4
];
const QL: Record<string, number> = { w: 4, 'h.': 3, h: 2, 'q.': 1.5, q: 1, e: 0.5, s: 0.25 };
export function sightPiece(level: number): Score {
  const L = clamp(Math.round(level), 1, 10), bars = L <= 2 ? 4 : 8;
  const pcs = L <= 4 ? [0] : L === 5 ? [0, 7, 5] : L <= 7 ? [0, 7, 5] : L === 8 ? [7, 5, 2, 10] : [2, 10, 9, 3];
  const pc = pick(pcs), key = MAJ_FIFTHS[pc];
  const deg = (base: number, d: number) => base + 12 * Math.floor(d / 7) + MAJ[((d % 7) + 7) % 7];
  const rootR = pc >= 9 ? 48 + pc : 60 + pc, rootL = pc >= 5 ? 36 + pc : 48 + pc;
  const pool = L <= 4 ? [0] : L <= 6 ? [0, 1] : L === 7 ? [1, 2] : L === 8 ? [1, 2] : L === 9 ? [1, 2, 3] : [1, 3, 4];
  const [lo, hi] = L < 7 ? [0, 4] : [-1, 7], maxLeap = L <= 2 ? 1 : L <= 5 ? 2 : 4;
  const chords = [0]; while (chords.length < bars - 2) chords.push(pick([0, 3, 4, 5].filter(c => c !== chords[chords.length - 1]))); chords.push(4, 0);
  let d = pick([0, 2, 4]);
  const melody = (root: number, bar: number, last: boolean): string => {
    if (last) { d = 0; return `${noteName(deg(root, 0))}:w`; }
    const tones = [0, 2, 4].map(t => (chords[bar] + t) % 7);
    return pick(RHYTHMS[pick(pool)]).split(' ').map((len, i) => {
      if (bar || i) {
        let best = d, bs = -1;                               // a few random steps; on the beat, lean to chord tones
        for (let k = 0; k < 5; k++) {
          const c = clamp(d + pick([-1, 1, -1, 1, 2, -2, 3, -3, 4].filter(s => Math.abs(s) <= maxLeap)), lo, hi);
          const s = Math.random() + (c === d ? -0.6 : 0) + (i % 2 === 0 && tones.includes(((c % 7) + 7) % 7) ? 0.7 : 0);
          if (s > bs) { bs = s; best = c; }
        }
        d = best;
      }
      return `${noteName(deg(root, d))}:${len}`;
    }).join(' ');
  };
  const rest = 'r:w', R: string[] = [], Lh: string[] = [];
  for (let b = 0; b < bars; b++) {
    const last = b === bars - 1, c = chords[b], low = (x: number) => noteName(deg(rootL, x));
    const lc = c >= 3 ? c - 7 : c;      // keep the bass clear of the right hand
    if (L === 1) { R.push(melody(rootR, b, last)); continue; }
    if (L === 2) { Lh.push(melody(rootL, b, last)); continue; }
    if (L === 3) { const right = b % 4 < 2; R.push(right || last ? melody(rootR, b, last) : rest); Lh.push(!right && !last ? melody(rootL, b, false) : last ? `${low(0)}:w` : rest); continue; }
    R.push(melody(rootR, b, last));
    if (last) Lh.push(`${low(0)}:w`);
    else if (L <= 5) Lh.push(`${low(c % 5)}:w`);
    else if (L <= 7) Lh.push(`${low(lc)}:h ${low(lc + 4)}`);
    else if (L <= 9) Lh.push(`${low(lc)}+${low(lc + 2)}+${low(lc + 4)}:${b % 2 ? 'h' : 'w'}${b % 2 ? ` ${low(lc)}+${low(lc + 2)}+${low(lc + 4)}` : ''}`);
    else Lh.push([0, 4, 2, 4, 0, 4, 2, 4].map((x, i) => low(lc + x) + (i ? '' : ':e')).join(' '));
  }
  return music({ title: `Sight reading, level ${L}`, bpm: 60 + Math.min(4, L) * 4, key, R: R.length ? R.join(' | ') : undefined, L: Lh.length ? Lh.join(' | ') : undefined });
}

// ---------- rhythm ----------
export interface RhythmPattern { tokens: string[]; onsets: number[]; beats: number }  // onsets in beats
const TAP: string[][] = [
  ['q q q q', 'h q q', 'q q h', 'h h', 'q r:q q q'],
  ['e e q e e q', 'q e e q q', 'e e e e q q', 'q e e h'],
  ['q. e q q', 'q. e q. e', 'q r:e e q q', 'e e q. e q'],
  ['e q e q q', 'r:e e r:e e q q', 'e q q q e', 'q. e e q e'],
  ['s s s s q e e q', 'e s s e s s q q', 'e. s q e. s q', 's s e q e e q'],
];
export function rhythm(level: number): RhythmPattern {
  const src = TAP[clamp(level, 1, 5) - 1], tokens = `${pick(src)} ${pick(src)}`.split(' ');
  const onsets: number[] = []; let pos = 0;
  for (const t of tokens) { const r = t.startsWith('r:'), len = r ? t.slice(2) : t; if (!r) onsets.push(pos); pos += len === 'e.' ? 0.75 : QL[len]; }
  return { tokens, onsets, beats: pos };
}
export const rhythmScore = (p: RhythmPattern, bpm: number): Score =>
  music({ bpm, key: 0, R: p.tokens.map(t => (t.startsWith('r:') ? t : 'B4:' + t)).join(' ') });
