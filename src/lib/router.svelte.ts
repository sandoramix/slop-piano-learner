// Pages live in the address after "#", so the back button and bookmarks work on any static host.
export const route = $state({ page: 'today', arg: '' });
const PLAYING = ['play', 'lesson', 'drill', 'welcome'];   // no list to return to
let origin = '';                                   // the list you came from, to return to after playing
function parse() {
  const [, page = '', ...rest] = location.hash.split('/');
  route.page = page || 'today'; route.arg = decodeURIComponent(rest.join('/'));
  if (!PLAYING.includes(route.page)) origin = location.hash;
}
export function initRouter() { parse(); addEventListener('hashchange', parse); }
export const href = (page: string, arg = '') => `#/${page}${arg ? '/' + encodeURIComponent(arg) : ''}`;
export const go = (page: string, arg = '') => { location.hash = href(page, arg); };
/** Leave the playing screen: back to where it was opened, or to its own place in the lists. */
export const leave = (page: string, arg = '') => { location.hash = origin || href(page, arg); };