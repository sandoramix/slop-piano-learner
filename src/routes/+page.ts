import { redirect } from '@sveltejs/kit';
import { href } from '#lib/nav.ts';
export const prerender = true;                   // also the page the service worker answers with when offline

/** The bare address: old links with a #, else the landing page the first time and today's plan after that. */
export async function load() {
  if (location.hash.startsWith('#/')) redirect(307, href(location.hash.slice(2)));
  const { isNew } = await import('#lib/store.svelte.ts');
  redirect(307, href(isNew() ? 'welcome' : 'today'));
}