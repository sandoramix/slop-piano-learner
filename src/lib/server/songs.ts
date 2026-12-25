// Songs the server can give: the bundled ones and those in SONGS_DIR.
import { readFile, stat } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { read } from '$app/server';
import { SONGS_DIR } from '$app/env/private';
import bundled from '../../../static/songs/index.json';

interface Entry { title: string; file: string }
const dir = resolve(SONGS_DIR);
/** Read each time, so new songs need no restart. `v` changes when the file does. */
export async function ownSongs() {
  let list: Entry[]; try { list = JSON.parse(await readFile(join(dir, 'index.json'), 'utf8')); } catch (e: any) { if (e.code !== 'ENOENT') console.error(`${join(dir, 'index.json')}: ${e.message}`); return []; }
  const found = await Promise.all(list.filter(e => e.title && typeof e.file === 'string' && basename(e.file) === e.file).map(async e => { try { return { ...e, own: true, v: Math.round((await stat(join(dir, e.file))).mtimeMs) }; } catch { console.error(`${join(dir, e.file)} is in index.json but not in the folder`); return null; } }));
  return found.filter(e => e !== null);
}
export const allSongs = async () => [...bundled, ...await ownSongs()];
const files = import.meta.glob<string>('../../../static/songs/*.mid', { query: '?url', import: 'default', eager: true });
/** The bytes of a listed song. Anything else in the folder is not given out. */
export async function songFile(file: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const own = (await ownSongs()).some(e => e.file === file) ? await readFile(join(dir, file)) : null; if (own) return new Uint8Array(own);
  const url = files[`../../../static/songs/${file}`]; return url ? new Uint8Array(await read(url).arrayBuffer()) : null;
}
/** The Android app asks from another origin. These files are public anyway. */
export const OPEN = { 'access-control-allow-origin': '*', 'cache-control': 'no-cache' };