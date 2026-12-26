import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fingerAll } from '../src/lib/fingering';
import { parseMIDI } from '../src/lib/midi';

interface Entry { title: string; file: string; category?: string; subcategory?: string; level?: number; by?: string; license?: string; url?: string }
const DIR = 'static/songs/', index = JSON.parse(readFileSync(DIR + 'index.json', 'utf8')) as Entry[], sources = readFileSync(DIR + 'SOURCES.md', 'utf8');
describe('bundled songs', () => {
  it('have different titles, because the title is also the id', () => expect(new Set(index.map(e => e.title)).size).toBe(index.length));
  it.each(index.filter(e => e.license).map(e => [e.title, e] as const))('%s: opens with both hands and says where it comes from', (_t, e) => {
    const sc = parseMIDI(new Uint8Array(readFileSync(DIR + e.file))); fingerAll(sc);
    for (const h of ['L', 'R']) expect(sc.notes.filter(n => n.hand === h).length).toBeGreaterThan(20);
    expect(sc.measures.length).toBeLessThan(400); expect(e.level).toBeGreaterThan(0);
    expect(e.by && e.url).toBeTruthy(); expect(sources).toContain(e.file);
  });
});
it('every song has a category, and a category with subcategories has one on each song', () => {
  const split = new Set(index.filter(e => e.subcategory).map(e => e.category));
  for (const e of index) { expect(e.category, e.title).toBeTruthy(); if (split.has(e.category)) expect(e.subcategory, e.title).toBeTruthy(); }
});
describe('Shchedryk', () => {
  const sc = parseMIDI(new Uint8Array(readFileSync(DIR + 'shchedryk.mid')));
  it('starts with its four-note motif: B flat, A, B flat, G', () => expect(sc.notes.slice(0, 4).map(n => n.midi)).toEqual([70, 69, 70, 67]));
  it('fills whole bars of three beats', () => { expect(sc.measures.length).toBe(68); expect(sc.measures[0].ts).toEqual([3, 4]); });
});