// What search engines and link previews see. The pages themselves are drawn in the browser (ssr = false).
// Songs from SONGS_DIR are never named here.
import bundled from '../../../static/songs/index.json';
import { DRILLS } from '../catalog';
import { LESSONS } from '../curriculum';
import { metaFor } from '../meta';
import { PIECES } from '../pieces';
import { setSongs, pathOf } from '../slug';

const free = [...PIECES.map(p => ({ id: 'b:' + p.title, title: p.title, credit: p.credit })), ...bundled.map(s => ({ id: 'm:' + s.title, title: s.title, credit: s.credit }))];
setSongs(free.map(s => s.id));
const songs = new Map(free.map(s => [pathOf(s.id), s])), byId = new Map(free.map(s => [s.id, s]));
const songPath = (id: string) => '/songs/' + encodeURIComponent(pathOf(id)).replace(/%3A/g, ':');
/** Every page worth finding. */
export const PATHS = ['/welcome', '/songs', '/learn', '/practice', ...free.map(s => songPath(s.id)), ...LESSONS.map(l => '/learn/' + l.id), ...DRILLS.map(d => '/practice/' + d.id)];

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const link = (path: string, text: string) => `<li><a href="${esc(path)}">${esc(text)}</a></li>`;
const APP = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Klaviatura', applicationCategory: 'EducationalApplication', operatingSystem: 'Any', isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'EUR' } };

export function seo(pathname: string, origin: string) {
  let path = pathname; try { path = decodeURIComponent(pathname); } catch { /* a broken address: no song has it */ }
  const [page, ...rest] = path.split('/').filter(Boolean), id = rest.join('/');
  const song = page === 'songs' || page === 'play' ? songs.get(id) ?? byId.get(id) : undefined, m = metaFor(path, song);
  const at = origin + (!page ? '/welcome' : song && page === 'songs' ? songPath(song.id) : pathname.replace(/\/+$/, '')), title = esc(m.title), about = esc(m.about);
  const head = `<title>${title}</title>
<meta name="description" content="${about}">
${m.index ? `<link rel="canonical" href="${esc(at)}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:site_name" content="Klaviatura">
<meta property="og:title" content="${title}"><meta property="og:description" content="${about}"><meta property="og:url" content="${esc(at)}">
<meta property="og:image" content="${esc(origin)}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">${!page || page === 'welcome' ? `\n<script type="application/ld+json">${JSON.stringify({ ...APP, url: origin + '/', description: m.about })}</script>` : ''}`;
  const list = page === 'songs' && !id ? free.map(s => link(songPath(s.id), s.title)) : page === 'learn' && !id ? LESSONS.map(l => link('/learn/' + l.id, metaFor('/learn/' + l.id).title.replace(': piano lesson · Klaviatura', '')))
    : page === 'practice' && !id ? DRILLS.map(d => link('/practice/' + d.id, d.title)) : [link('/songs', 'Songs'), link('/learn', 'Course'), link('/practice', 'Exercises')];
  const body = `<noscript><h1>${title}</h1><p>${about}</p><p>Klaviatura needs JavaScript to run.</p><ul>${list.join('')}</ul></noscript>`;
  return { index: m.index, head, body };
}