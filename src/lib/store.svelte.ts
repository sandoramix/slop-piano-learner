// Everything remembered between visits, all in this browser's localStorage: settings, imported songs, progress.
import { asset } from '$app/paths';
import { SITE_URL } from '$app/env/public';
import { pathOf, setSongs } from './slug';
import { fileAt, forgetRemote, isKept, keptList, remoteFile, remoteList } from './remote';
import { inAndroidApp } from './updater.svelte';
import { difficulty, handSettings, pack, simpleScore, sliceBars, unpack, type Packed, type Score } from './score';
import { parseMIDI } from './midi';
import { parseMusicXML, readMXL } from './musicxml';
import { fingerAll } from './fingering';
import { PIECES } from './pieces';

const PREF_KEY = 'pp_prefs_v1', LIB_KEY = 'pp_lib_v1', PROG_KEY = 'pp_progress_v1';
function read<T>(key: string, empty: T): T {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? empty; } catch { return empty; }
}
function write(key: string, v: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; }
}

// ---------- settings ----------
export interface Prefs {
  theme: 'auto' | 'light' | 'dark'; look: number;   // look: which design the theme was chosen in
  view: 'falling' | 'sheet' | 'both';
  kb: 'fit' | 'zoom' | 'follow';
  kbSize: 'full' | 'small' | 'mini';
  labels: 'all' | 'c' | 'none';
  names: 'doremi' | 'cyr' | 'letters';           // see names.svelte.ts
  noteText: 'fing' | 'names' | 'none';
  hands: boolean; handStyle: '2d' | '3d'; ribbon: boolean; sheetNums: boolean;
  calm: boolean; clef: 'auto' | 'R' | 'L'; staff: boolean;
  inst: string; volume: number;
  micId: string; sens: number; lat: number; anyOct: boolean;
  midiIn: string; midiSound: boolean;
  orient: 'auto' | 'landscape'; noRotate: boolean;
  goal: number;                                  // minutes a day
  section: string;                               // last opened part of the song list
  site: string;                                  // Android: website the songs come from, "" = the one built in
  seen: boolean;                                 // has been past the landing page
}
const DEFAULTS: Prefs = {
  theme: 'dark', look: 2, view: 'falling', kb: 'fit', kbSize: 'full', labels: 'c', names: 'doremi', noteText: 'fing',
  hands: true, handStyle: '2d', ribbon: true, sheetNums: true,
  calm: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  clef: 'auto', staff: true, inst: 'piano', volume: 100,
  micId: '', sens: 60, lat: 120, anyOct: false, midiIn: 'all', midiSound: false,
  orient: 'auto', noRotate: false, goal: 15, site: '', section: 'classics', seen: false,
};
const saved = read<Partial<Prefs>>(PREF_KEY, {});
if (saved.look !== 2) { saved.look = 2; if (saved.theme === 'auto') delete saved.theme; }   // "auto" was only the old default: dark comes first now
export const prefs = $state<Prefs>({ ...DEFAULTS, ...saved });
handSettings.staffOrder = prefs.staff;

// ---------- progress ----------
export interface Day { sec: number; notes: number }
export interface LessonLog { stars: number; at: number; box: number; due: number }
export interface SongLog { stars: number; best: number; speed: number; plays: number; last: number; errs: Record<string, number> }
export interface DrillLog { n: number; ok: number; ms: number; last: number }
export interface Progress {
  days: Record<string, Day>; lessons: Record<string, LessonLog>; songs: Record<string, SongLog>;
  drills: Record<string, DrillLog>; sight: { level: number; hist: { at: number; level: number; acc: number }[] };
  done: { day: string; ids: string[] };         // today's session: finished items
}
const emptyProgress = (): Progress => ({ days: {}, lessons: {}, songs: {}, drills: {}, sight: { level: 1, hist: [] }, done: { day: '', ids: [] } });
export const progress = $state<Progress>({ ...emptyProgress(), ...read<Partial<Progress>>(PROG_KEY, {}) });

$effect.root(() => {
  $effect(() => { write(PREF_KEY, $state.snapshot(prefs)); });
  $effect(() => { write(PROG_KEY, $state.snapshot(progress)); });
});

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); };
const today = (): Day => (progress.days[dayKey()] ??= { sec: 0, notes: 0 });

/** Time counts only while something is happening: see the ticker in App.svelte. */
export function addPractice(sec: number, notes: number) { const d = today(); d.sec += sec; d.notes += notes; }
export const minutesOn = (key: string) => Math.floor((progress.days[key]?.sec ?? 0) / 60);
/** Days in a row with at least two minutes. Today does not break the run until it is over. */
export function streak(): number {
  let n = 0, i = minutesOn(dayKey()) >= 2 ? 0 : 1;
  while (minutesOn(daysAgo(i)) >= 2) { n++; i++; }
  return n;
}

const DAY = 864e5, BOXES = [1, 3, 7, 16, 35, 90];  // days until a lesson comes back for review
export function finishLesson(id: string, stars: number) {
  const old = progress.lessons[id], now = Date.now();
  // a good review moves it further away, a poor one brings it back tomorrow
  const box = !old ? 0 : stars < 2 ? 0 : now >= old.due ? Math.min(BOXES.length - 1, old.box + 1) : old.box;
  progress.lessons[id] = { stars: Math.max(stars, old?.stars ?? 0), at: now, box, due: now + BOXES[box] * DAY };
}
export const lessonDone = (id: string) => !!progress.lessons[id];

export interface RunResult { stars: number; acc: number; speed: number; errs: Record<number, number>; whole: boolean; timed: boolean }
export function recordRun(id: string, r: RunResult) {
  const s = (progress.songs[id] ??= { stars: 0, best: 0, speed: 0, plays: 0, last: 0, errs: {} });
  s.plays++; s.last = Date.now();
  if (r.whole) {
    if (r.stars > s.stars) s.stars = r.stars;
    if (r.timed && r.acc >= s.best) { s.best = r.acc; s.speed = Math.max(s.speed, r.speed); }
  }
  // trouble per bar: fades as the bar gets clean, grows with new mistakes
  for (const [bar, e] of Object.entries(r.errs)) {
    const v = (s.errs[bar] ?? 0) * 0.5 + e;
    if (v < 0.3) delete s.errs[bar]; else s.errs[bar] = +v.toFixed(2);
  }
}
export function logDrill(key: string, ok: boolean, ms: number) {
  const d = (progress.drills[key] ??= { n: 0, ok: 0, ms: 0, last: 0 });
  // moving averages, so old mistakes stop counting once you have learned it
  const w = Math.max(0.15, 1 / (d.n + 1));
  d.ok = d.ok * (1 - w) + (ok ? w : 0); d.ms = d.ms * (1 - w) + Math.min(ms, 15000) * w; d.n++; d.last = Date.now();
}
/** Pick what is weakest or least seen, with some randomness so it does not feel like a loop. */
export function weakest(keys: string[], not?: string): string {
  let best = keys[0], bs = -Infinity;
  for (const k of keys) {
    if (k === not && keys.length > 1) continue;
    const d = progress.drills[k];
    const s = (d ? (1 - d.ok) * 2 + Math.min(1, d.ms / 8000) + 1 / (d.n + 1) : 1.4) + Math.random() * 1.1;
    if (s > bs) { bs = s; best = k; }
  }
  return best;
}
export function markDone(id: string) {
  const k = dayKey(); if (progress.done.day !== k) progress.done = { day: k, ids: [] };
  if (!progress.done.ids.includes(id)) progress.done.ids.push(id);
}
export const isDone = (id: string) => progress.done.day === dayKey() && progress.done.ids.includes(id);

// ---------- songs ----------
export interface SongInfo { id: string; title: string; credit?: string; group: string; groupName: string; sub?: string; by?: string; license?: string; url?: string; sec: number; notes: number; level?: number }
interface IndexEntry { title: string; file: string; credit?: string; len?: string; notes?: number; bars?: [number, number]; category?: string; subcategory?: string; level?: number; by?: string; license?: string; url?: string; own?: boolean; v?: number; from?: string }
export const songs = $state<{ index: IndexEntry[]; mine: Record<string, Packed>; error: string }>({ index: [], mine: {}, error: '' });
songs.mine = read<Record<string, Packed>>(LIB_KEY, {});

/** Where songs beyond the bundled ones come from: this site's server, or in the Android app the website set there. null: nowhere. */
export const site = () => (inAndroidApp() ? prefs.site || SITE_URL || null : '');
export const pulled = $state({ total: 0, kept: 0, busy: false, error: '' });      // Android: songs of the website on this phone

let refreshing: Promise<void> | undefined;
export async function loadSongIndex() {
  try {
    const r = await fetch(asset('songs/index.json'), { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const bundled: IndexEntry[] = await r.json(), have = new Set(bundled.map(e => e.title)), from = site();
    const add = (list: IndexEntry[]) => { songs.index = [...bundled, ...list.filter(e => e.title && e.file && !have.has(e.title)).map(e => ({ ...e, from: fileAt(from!, e) }))]; nameSongs(); };
    songs.error = ''; if (from === null) { add([]); return; }
    // the list from last time first, so a slow or unreachable website holds nothing up
    const kept = await keptList<IndexEntry>(from); add(kept ?? []);
    refreshing = remoteList<IndexEntry>(from).then(list => { add(list); if (from) void pullSongs(); }, () => {});
    if (!kept) await refreshing;
  } catch { songs.error = 'The bundled songs could not be loaded. Check your connection, then reload the page.'; }
}
/** Android: puts every song of the website on the phone. */
async function pullSongs() {
  if (pulled.busy) return; const urls = [...new Set(songs.index.flatMap(e => e.from ?? []))]; Object.assign(pulled, { total: urls.length, kept: 0, busy: true, error: '' });
  for (const u of urls) { try { if (!await isKept(u)) await remoteFile(u); pulled.kept++; } catch { pulled.error = 'Some songs could not be downloaded. Try again when the website can be reached.'; } }
  pulled.busy = false;
}
/** Android: use the songs of this website from now on. Throws a sentence for the user when it has none. */
export async function connectSite(address: string) {
  let u: URL; try { u = new URL(/^\w+:\/\//.test(address.trim()) ? address.trim() : 'https://' + address.trim()); } catch { throw new Error('This is not a web address.'); }
  if (u.protocol !== 'https:') throw new Error('The address must start with https://');
  for (const base of new Set([(u.origin + u.pathname).replace(/\/+$/, ''), u.origin])) {
    if (!await remoteList(base).catch(() => null)) continue;
    prefs.site = base; await loadSongIndex(); await refreshing; return;
  }
  throw new Error('No songs found there. Check the address, and that the website is this app and can be reached.');
}
const secOf = (len?: string) => { const [m, s] = (len ?? '0:0').split(':').map(Number); return m * 60 + s; };
/** A section of the song list. Songs name theirs with "category"; the name in any case is the same section. */
const section = (name: string) => ({ group: name.toLowerCase(), groupName: name });
/** The sections these songs make: the course first, then categories as they appear, then Extra and your own. */
export function sectionsOf(list: SongInfo[]): [string, string][] {
  const found = new Map<string, string>(), rank = (g: string) => (g === 'classics' ? 0 : g === 'extra' ? 2 : g === 'mine' ? 3 : 1);
  for (const s of list) if (!found.has(s.group)) found.set(s.group, s.groupName);
  return [...found].sort((a, b) => rank(a[0]) - rank(b[0]));
}
const library = $derived<SongInfo[]>([
    ...Object.entries(songs.mine).map(([k, p]) => ({ id: 'l:' + k, title: k, group: 'mine', groupName: 'Yours', sec: p.measures.at(-1)?.[1] ?? 0, notes: p.notes.length })),
    ...PIECES.map(p => ({ id: 'b:' + p.title, title: p.title, credit: p.credit, group: 'classics', groupName: 'Course', sec: p.sec, notes: p.notes, level: p.level })),
    ...songs.index.map(s => ({ id: 'm:' + s.title, title: s.title, credit: s.credit, ...section(s.category?.trim() || (s.from ? 'Extra' : 'Famous')), sub: s.subcategory?.trim() || undefined, sec: secOf(s.len), notes: s.notes ?? 0, level: s.level, by: s.by, license: s.license, url: s.url })),
]);
export const allSongs = () => library;
const nameSongs = () => setSongs(allSongs().map(s => s.id));
nameSongs();
/** The id of the song an address means: a short name, or the full id in older links. */
export const songAt = (arg: string) => (allSongs().find(s => s.id === arg) ?? allSongs().find(s => pathOf(s.id) === arg))?.id;
/** Same, waiting for the song lists if needed. An unknown name is returned as it is. */
export async function findSong(arg: string): Promise<string> {
  let id = songAt(arg); for (const wait of [loadSongIndex, () => refreshing]) if (!id) { await wait(); id = songAt(arg); }
  return id ?? arg;
}
export const songInfo = (id: string) => allSongs().find(s => s.id === id);
export const levelOf = (s: SongInfo) => s.level ?? difficulty(s.notes, s.sec);
export const levelWord = (n: number) => (n <= 3 ? 'Easy' : n <= 6 ? 'Medium' : 'Hard');
export async function openSong(id: string): Promise<Score> {
  if (!/^[lbm]:/.test(id)) throw new Error('This song is not in the library.');
  const name = id.slice(2);
  let sc: Score;
  if (id.startsWith('m:')) {
    let e = songs.index.find(s => s.title === name);
    for (const wait of [loadSongIndex, () => refreshing]) if (!e) { await wait(); e = songs.index.find(s => s.title === name); }
    if (!e) throw new Error('This song is not in the library any more.');
    const file = async () => { const r = await fetch(asset(`songs/${e.file}` as 'songs/index.json')); if (!r.ok) throw new Error(`Could not download ${e.file} (HTTP ${r.status}).`); return r.arrayBuffer(); };
    sc = parseMIDI(new Uint8Array(await (e.from ? remoteFile(e.from) : file())));
    if (e.bars) sc = sliceBars(sc, ...e.bars);
    sc.title = e.title;
  } else if (id.startsWith('b:')) {
    const p = PIECES.find(x => x.title === name);
    if (!p) throw new Error('This song is not in the library any more.');
    sc = p.make();
  } else {
    const p = songs.mine[name];
    if (!p) throw new Error('This song is not in this browser. Import it again.');
    sc = unpack($state.snapshot(p) as Packed);
  }
  fingerAll(sc);
  return sc;
}
export function saveSong(sc: Score): string {
  songs.mine[sc.title] = pack(sc);
  if (!write(LIB_KEY, $state.snapshot(songs.mine))) { delete songs.mine[sc.title]; throw new Error('Browser storage is full. Remove a song you no longer need, then import again.'); }
  prefs.section = 'mine'; nameSongs(); return 'l:' + sc.title;
}
export function removeSong(id: string) { delete songs.mine[id.slice(2)]; delete progress.songs[id]; write(LIB_KEY, $state.snapshot(songs.mine)); nameSongs(); }
export async function importFile(file: File, taken?: Set<string>): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let sc: Score;
  if (String.fromCharCode(...buf.subarray(0, 4)) === 'MThd') sc = parseMIDI(buf);
  else if (buf[0] === 0x50 && buf[1] === 0x4b) sc = parseMusicXML(readMXL(buf));
  else sc = parseMusicXML(new TextDecoder('utf-8').decode(buf));
  if (!sc.notes.length) throw new Error('There are no notes in this file.');
  // several files at once often share a title inside, such as 'Piano'
  if (!sc.title || taken?.has(sc.title)) sc.title = file.name.replace(/\.[^.]+$/, '');
  taken?.add(sc.title);
  return saveSong(sc);
}
/** One file or many. Those that cannot be read are named, the others are kept. */
export async function importFiles(files: Iterable<File>): Promise<{ ids: string[]; error: string }> {
  const ids: string[] = [], bad: string[] = [], taken = new Set<string>();
  for (const f of files) try { ids.push(await importFile(f, taken)); } catch (e: any) { bad.push(`“${f.name}” could not be imported. ${e.message}`); }
  const more = bad.length > 3 ? ` And ${bad.length - 3} more.` : '';
  return { ids, error: bad.slice(0, 3).join(' ') + more };
}
export const addMelody = (title: string, notes: string) => saveSong(simpleScore(title || 'My melody', notes));

/** Nothing saved yet: someone who opens the app for the first time. */
export const isNew = () => !prefs.seen && !Object.keys(progress.days).length && !Object.keys(progress.lessons).length && !Object.keys(progress.songs).length && !Object.keys(songs.mine).length;

// ---------- reset ----------
export interface Wipe { progress: boolean; songs: boolean; prefs: boolean }
/** Deletes the chosen saves for good. */
export function resetSaves(w: Wipe) {
  if (w.progress) Object.assign(progress, emptyProgress());
  if (w.songs) {
    for (const k of Object.keys(songs.mine)) { delete songs.mine[k]; delete progress.songs['l:' + k]; }
    write(LIB_KEY, {}); prefs.site = ''; void forgetRemote().then(loadSongIndex);
  }
  if (w.prefs) { Object.assign(prefs, DEFAULTS); handSettings.staffOrder = prefs.staff; }
}

// ---------- backup ----------
export const exportBackup = () => JSON.stringify({ app: 'klaviatura', v: 1, prefs: $state.snapshot(prefs), progress: $state.snapshot(progress), songs: $state.snapshot(songs.mine) });
export function importBackup(text: string) {
  let b: any; try { b = JSON.parse(text); } catch { b = null; }
  if (!['klaviatura', 'piano-practice'].includes(b?.app) ||   // the app's name until v0.3
      typeof b.progress !== 'object') throw new Error('This is not a backup file from this app.');
  Object.assign(progress, emptyProgress(), b.progress);
  Object.assign(prefs, DEFAULTS, b.prefs, { micId: '', midiIn: 'all' });   // device ids do not carry over
  Object.assign(songs.mine, b.songs ?? {});
  if (!write(LIB_KEY, $state.snapshot(songs.mine))) throw new Error('Progress was restored, but browser storage is too full for all songs.');
}
