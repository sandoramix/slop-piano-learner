// Pages live in the address after "#", so the back button and bookmarks work on any static host.
export const route = $state({ page: 'today', arg: '' });
function parse() {
  const [, page = '', ...rest] = location.hash.split('/');
  route.page = page || 'today'; route.arg = decodeURIComponent(rest.join('/'));
}
export function initRouter() { parse(); addEventListener('hashchange', () => { parse(); scrollTo(0, 0); }); }
export const href = (page: string, arg = '') => `#/${page}${arg ? '/' + encodeURIComponent(arg) : ''}`;
export const go = (page: string, arg = '') => { location.hash = href(page, arg); };
