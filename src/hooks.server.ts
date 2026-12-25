import type { Handle } from '@sveltejs/kit/hooks';
/** Old start address to the new one, and keeps the site out of search engines (see README). */
export const handle: Handle = async ({ event, resolve }) => {
  if (event.url.pathname.endsWith('/index.html')) return new Response(null, { status: 302, headers: { location: event.url.pathname.slice(0, -10) } });
  const r = await resolve(event);
  r.headers.set('x-robots-tag', 'noindex, nofollow, noarchive, nosnippet'); r.headers.set('x-content-type-options', 'nosniff');
  return r;
};