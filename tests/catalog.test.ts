import { describe, expect, it } from 'vitest';
import { drillById, UNIT_LINKS } from '../src/lib/catalog';
import { COURSE } from '../src/lib/curriculum';
import { PIECES } from '../src/lib/pieces';

describe('links between course, exercises and songs', () => {
  it('has one entry per unit', () => expect(UNIT_LINKS.length).toBe(COURSE.length));
  it('points only at things that exist', () => {
    for (const u of UNIT_LINKS) {
      expect(u.drills.filter(d => !drillById(d))).toEqual([]);
      expect(u.songs.filter(s => !PIECES.some(p => 'b:' + p.title === s))).toEqual([]);
    }
  });
});