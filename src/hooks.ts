import type { Reroute } from '@sveltejs/kit/hooks';
import { browser } from '$app/env';
/** Installed copies of the old version start at /index.html. Online the server redirects, offline this does it. */
export const reroute: Reroute = ({ url }) => (browser && url.pathname.endsWith('/index.html') ? url.pathname.slice(0, -10) : undefined);