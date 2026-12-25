// Songs that come over the network: from this site's own server, or in the Android app from the website.
// What was fetched once stays in the browser's cache, so it also opens offline.
import { resolve } from '$app/paths';

const cache = async () => ('caches' in globalThis ? caches.open('site-songs') : null);
/** The songs address of a website, "" being the one this page came from. */
export const songsAt = (site: string, file = '') => (site ? site + '/api/songs' : resolve('/api/songs')) + (file ? '/' + encodeURIComponent(file) : '');

/** The list as it is now. */
export async function remoteList<T>(site: string): Promise<T[]> {
  const url = songsAt(site), r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(8000) }), copy = r.clone(), list = r.ok ? await r.json() : null;
  if (!Array.isArray(list)) throw new Error('no songs there');
  await (await cache())?.put(url, copy); return list;
}
/** The list as it was last time, null when it was never fetched. */
export const keptList = async <T>(site: string): Promise<T[] | null> => (await (await (await cache())?.match(songsAt(site)))?.json()) ?? null;/** `v` is part of the address, so a changed file is a new one. */
export const fileAt = (site: string, e: { file: string; v?: number }) => songsAt(site, e.file) + (e.v ? '?v=' + e.v : '');
export async function remoteFile(url: string): Promise<ArrayBuffer> {
  const c = await cache(), old = await c?.match(url); if (old) return old.arrayBuffer();
  const r = await fetch(url); if (!r.ok) throw new Error(`The song could not be downloaded (HTTP ${r.status}).`);
  await c?.put(url, r.clone()); return r.arrayBuffer();
}
export const isKept = async (url: string) => !!(await (await cache())?.match(url));
export const forgetRemote = async () => { if ('caches' in globalThis) await caches.delete('site-songs'); };