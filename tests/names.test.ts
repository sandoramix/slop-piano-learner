import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/lib/curriculum';
import { prefs } from '../src/lib/store.svelte';
import { say, songTitle, tell } from '../src/lib/names.svelte';
import { parseNote } from '../src/lib/util';

describe('note names', () => {
  it('translates notes, chords and slash chords', () => {
    prefs.names = 'doremi'; expect(['C4', 'F#4', 'Bb', 'Am7', 'Gsus4', 'C/E'].map(say)).toEqual(['Do4', 'Fa♯4', 'Si♭', 'Lam7', 'Solsus4', 'Do/Mi']);
    prefs.names = 'cyr'; expect(say('G4')).toBe('Соль4'); prefs.names = 'letters'; expect(say('G4')).toBe('G4');
  });
  it('translates built-in titles only', () => { prefs.names = 'doremi'; expect(['b:C major scale', 'b:Prelude in C (bars 1–19)', 'b:Canon theme', 'l:C major scale'].map(songTitle)).toEqual(['Do major scale', 'Prelude in Do (bars 1–19)', 'Canon theme', 'C major scale']); });
  it('reads typed notes in every style', () => expect(['F#4', 'Fa#4', 'sol4', 'Фа#4', 'соль4', 'mib4', 'xx4', 'do'].map(parseNote)).toEqual([66, 66, 67, 66, 67, 63, null, null]));
  it('leaves no letter names in the lessons', () => {
    prefs.names = 'doremi';
    for (const l of LESSONS) for (const t of [l.title, l.goal, ...l.steps.flatMap(s => s.k === 'say' ? [s.h, ...s.p] : s.k === 'play' ? [s.h, s.tip] : s.k === 'quiz' ? [s.q, s.why, ...s.a] : [s.h])]) {
      const out = tell(t); expect(out).not.toMatch(/[{}]|(?<![\w♯♭])[B-G](#|b|m|7)?s?(?![\w'’])/);
    }
  });
});
