// Title and description of every address: for the browser tab, search engines and link previews.
import { DRILLS } from './catalog';
import { LESSONS } from './curriculum';

export interface Meta { title: string; about: string; index: boolean }
export const TAGLINE = 'Learn piano by playing it';
const plain = (s: string) => s.replace(/\{([^}]+)\}/g, '$1');                  // {C} is a note name, shown the way the user prefers
const PAGES: Record<string, [title: string, about: string]> = {
  '': [TAGLINE, 'Free piano lessons and songs in the browser. It listens to your piano, waits for the right key and shows both hands and finger numbers. No account, no ads.'],
  songs: ['Piano songs with finger numbers', 'Ukrainian and Slavic music, famous classics and folk songs for piano. Hear them, see both hands on the keys and play along with falling notes or sheet music. Free.'],
  learn: ['Free piano course', `${LESSONS.length} short piano lessons, from finding the first key to improvising over chords. Free, no account.`],
  practice: ['Piano exercises', 'Scales, chords, sight reading, rhythm and ear training for piano, with standard fingering. Free, no account.'],
};
const OTHER: Record<string, string> = { today: 'Today', progress: 'Progress', settings: 'Settings', drill: 'Exercise', lesson: 'Lesson' };
const named = (name: string, about: string, index = true): Meta => ({ title: `${name} · Klaviatura`, about, index });

/** `song` is the piece an address like /songs/shchedryk-m-leontovych stands for, if it is one of the free ones. */
export function metaFor(path: string, song?: { title: string; credit?: string }): Meta {
  const [page, id] = path.split('/').filter(Boolean);
  if (!page || page === 'welcome') return { title: `Klaviatura: ${TAGLINE.toLowerCase()}`, about: PAGES[''][1], index: true };
  if (id && (page === 'songs' || page === 'play') && song)
    return named(song.title, `Learn “${song.title}”${song.credit ? ` (${song.credit})` : ''} on the piano: hear it, see both hands and finger numbers, and play at your own speed. Free, no account.`, page === 'songs');
  if (id && page === 'learn') { const l = LESSONS.find(l => l.id === id); if (l) return named(`${plain(l.title)}: piano lesson`, `Free piano lesson, ${l.min} minutes. ${plain(l.goal)}.`); }
  if (id && page === 'practice') { const d = DRILLS.find(d => d.id === id); if (d) return named(d.title, `Free piano exercise: ${plain(d.about)}. ${plain(d.how)}`); }
  const p = PAGES[page]; return p ? named(p[0], p[1], !id) : named(OTHER[page] ?? TAGLINE, PAGES[''][1], false);
}