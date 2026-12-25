// How notes are called on screen. The data always uses letters (C4, F#m); only what you read changes.
// In lesson texts a note or chord is written in braces: "{C} is left of {D}".
import { prefs } from './store.svelte';
import { noteName, pcName } from './util';

export type NameStyle = 'doremi' | 'cyr' | 'letters';
const SYL: Record<'doremi' | 'cyr', Record<string, string>> = {
  doremi: { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' },
  cyr: { C: 'До', D: 'Ре', E: 'Мі', F: 'Фа', G: 'Соль', A: 'Ля', B: 'Сі' },
};
/** A note, key or chord: "F#4" -> "Fa♯4", "Am7" -> "Lam7", "C/E" -> "Do/Mi". */
export function say(name: string): string {
  const s = prefs.names; if (s === 'letters') return name;
  return name.replace(/(^|\/)([A-G])([#b]?)/g, (_m, p, l, acc) => p + SYL[s][l] + (acc === '#' ? '♯' : acc === 'b' ? '♭' : ''));
}
export const tell = (text: string) => text.replace(/\{([^}]+)\}/g, (_m, n) => say(n));
export const sayNote = (midi: number) => say(noteName(midi));
export const sayPc = (midi: number) => say(pcName(midi));
/** Built-in pieces have the key in their title; the title is also their id, so it is translated only for display. */
export const songTitle = (id: string) => {
  const t = id.slice(2); return id.startsWith('b:') ? t.replace(/^([A-G][#b]?)(?= (major|minor))|(?<= in )([A-G][#b]?)(?![\w#])/g, n => say(n)) : t;
};
