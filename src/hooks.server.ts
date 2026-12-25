import type { Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { seo } from '#lib/server/seo.ts';

const HOME = 'https://klaviatura.app.sandoramix.dev';   // "/" is made during the build, when no address is known yet
/** Old start address to the new one, and what search engines should know about each page. */
export const handle: Handle = async ({ event, resolve }) => {
  const path = event.url.pathname;
  if (path.endsWith('/index.html')) return new Response(null, { status: 302, headers: { location: path.slice(0, -10) } });
  const s = seo(path, building ? HOME : event.url.origin);
  const r = await resolve(event, { transformPageChunk: ({ html }) => html.replace(/<title>[^<]*<\/title>/, () => s.head).replace(/(<body[^>]*>)/, (_, b) => b + '\n' + s.body) });
  const page = r.headers.get('content-type')?.startsWith('text/html');
  if (path.startsWith('/api/') || (page && (!s.index || r.status >= 400))) r.headers.set('x-robots-tag', 'noindex');
  r.headers.set('x-content-type-options', 'nosniff'); return r;
};