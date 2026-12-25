import { describe, expect, it } from 'vitest';
import { PATHS, seo } from '../src/lib/server/seo';

const AT = 'https://example.org';
describe('what search engines see', () => {
  it('every page in the sitemap may be indexed and is its own canonical address', () => {
    expect(new Set(PATHS).size).toBe(PATHS.length);
    for (const p of PATHS) { const s = seo(p, AT); expect(s.index, p).toBe(true); expect(s.head).toContain(`<link rel="canonical" href="${AT}${p}">`); }
  });
  it('has a title of its own for every page', () => expect(new Set(PATHS.map(p => seo(p, AT).head.match(/<title>(.*)<\/title>/)![1])).size).toBe(PATHS.length));
  it('names a song', () => expect(seo('/songs/shchedryk-m-leontovych', AT).head).toContain('<title>Щедрик (М. Леонтович) · Klaviatura</title>'));
  it('sends the old long address to the short one', () => expect(seo('/songs/m:' + encodeURIComponent('Щедрик (М. Леонтович)'), AT).head).toContain(`href="${AT}/songs/shchedryk-m-leontovych"`));
  it.each(['/today', '/progress', '/settings/backup', '/play/shchedryk-m-leontovych', '/lesson/keys', '/songs/some-song-of-my-own', '/songs/%E0%A4%A', '/nope'])('%s stays out', p => {
    const s = seo(p, AT); expect(s.index).toBe(false); expect(s.head).toContain('content="noindex"');
  });
  it('escapes what comes from the address', () => { const s = seo('/songs/"><script>x', AT); expect(s.head + s.body).not.toContain('<script>x'); });
});