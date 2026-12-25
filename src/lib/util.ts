// Constants and small helpers shared by everything that deals with notes.
export type Hand = 'L' | 'R';

export const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const IS_BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
export const GROUP = 0.035; // notes within this many seconds form one chord/step
export const LOWEST = 21;
export const HIGHEST = 108;

export const isBlack = (m: number) => !!IS_BLACK[((m % 12) + 12) % 12];
export const noteName = (m: number) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
export const pcName = (m: number) => NAMES[((m % 12) + 12) % 12];
export const freqOf = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** First index with get(arr[i]) >= t (arr sorted by get). */
export function lb<T>(arr: T[], t: number, get: (x: T) => number): number {
  let a = 0, b = arr.length;
  while (a < b) { const m = (a + b) >> 1; if (get(arr[m]) < t) a = m + 1; else b = m; }
  return a;
}
export const byT = (x: { t: number }) => x.t;
export const byT0 = (x: { t0: number }) => x.t0;

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SYLLABLE: Record<string, number> = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11, до: 0, ре: 2, мі: 4, ми: 4, фа: 5, соль: 7, ля: 9, сі: 11, си: 11 };
/** "F#4", "Fa#4" or "Фа#4" -> 66, null when it is not a note. */
export function parseNote(tok: string): number | null {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(tok);
  if (!m) {
    const s = /^(\p{L}+?)([#♯b♭]?)(-?\d)$/u.exec(tok.toLowerCase()), pc = s ? SYLLABLE[s[1]] : undefined;
    return s && pc !== undefined ? (parseInt(s[3]) + 1) * 12 + pc + (/[#♯]/.test(s[2]) ? 1 : s[2] ? -1 : 0) : null;
  }
  return (parseInt(m[3]) + 1) * 12 + LETTER[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
export const N = (s: string) => {
  const m = parseNote(s);
  if (m === null) throw new Error('Bad note: ' + s);
  return m;
};

/**
 * Horizontal position on the keyboard, in white-key widths. White keys sit at their centre (C = .5),
 * black keys on the boundary between two whites. Everything that draws keys or hands uses this unit.
 */
const KEY_X = [0.5, 1, 1.5, 2, 2.5, 3.5, 4, 4.5, 5, 5.5, 6, 6.5];
export const keyX = (m: number) => Math.floor(m / 12) * 7 + KEY_X[m % 12];

export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export function shuffle<T>(a: readonly T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** Overtones of a lower note in the list, which a microphone hears as if they were played. */
const OVERTONES = [12, 19, 24, 28, 31, 34, 36];
export const dropOvertones = (notes: number[]) => notes.filter(m => !notes.some(low => OVERTONES.includes(m - low)));
/** Seconds a hand takes to a place `dist` white keys away when the next note is `gap` seconds off: quick, and never more than half of it. */
export const travel = (gap: number, dist: number) => Math.min(gap * 0.5, 0.14 + 0.022 * dist);
