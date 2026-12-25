import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PIECES } from '../src/lib/pieces';
import { pathOf, setSongs, slug } from '../src/lib/slug';

test('short names read well', () => {
  expect(slug('m:Сонатина Op. 36 No. 1, II. Andante (М. Клементі)')).toBe('sonatyna-op-36-no-1-ii-andante-m-klementi');
  expect(slug('m:Їхав козак за Дунай')).toBe('yikhav-kozak-za-dunai');
  expect(slug('m:Étude in C♯ minor, Op. 2 No. 1')).toBe('etude-in-c-sharp-minor-op-2-no-1');
  expect(slug('m:Nocturne in E♭ major, Op. 9 No. 2')).toBe('nocturne-in-e-flat-major-op-9-no-2');
  expect(slug('l:My song!')).toBe('my-my-song');
});
test('every bundled song has its own plain one', () => {
  const ids = [...PIECES.map(p => 'b:' + p.title), ...JSON.parse(readFileSync('static/songs/index.json', 'utf8')).map((e: { title: string }) => 'm:' + e.title)];
  const all = ids.map(slug); expect(new Set(all).size).toBe(all.length); for (const s of all) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
});
test('a second song with the same short name keeps its full id', () => {
  setSongs(['l:Love Story', 'l:Love story!']);
  expect(pathOf('l:Love Story')).toBe('my-love-story'); expect(pathOf('l:Love story!')).toBe('l:Love story!'); expect(pathOf('l:???')).toBe('l:???');
});