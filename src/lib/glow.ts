// Light that answers the sound: every note, played by you or by the app, is a strike that rings out.
// The falling notes, the keyboard and the page background all read the same strikes.
import { prefs } from './store.svelte';

export interface Strike { m: number; at: number; v: number }
let strikes: Strike[] = [];
const RING = 1600, still = matchMedia('(prefers-reduced-motion: reduce)');
/** No moving light when the app or the device asks for less motion. */
export const calm = () => prefs.calm || still.matches;

/** A note sounds, now or in `delay` seconds. Returns a function that calls it off if it has not sounded yet. */
export function strike(m: number, vel = 92, delay = 0): () => void {
  const now = performance.now(), at = now + delay * 1000;
  strikes = strikes.filter(s => now - s.at < RING);
  if (!strikes.some(s => s.m === m && Math.abs(s.at - at) < 60)) strikes.push({ m, at, v: Math.min(1, vel / 110) });   // a key and its own sound are one strike
  return () => { const t = performance.now(); strikes = strikes.filter(s => s.m !== m || s.at !== at || s.at <= t); };
}
/** Strikes still ringing, with their age from 0 to 1. */
export const ringing = (now: number) => strikes.filter(s => s.at <= now && now - s.at < RING).map(s => ({ m: s.m, v: s.v, age: (now - s.at) / RING }));
/** How much is sounding, from 0 to 1. */
export function energy(now: number) {
  let e = 0; for (const s of strikes) if (s.at <= now) e += s.v * Math.exp((s.at - now) / 420);
  return 1 - Math.exp(-0.75 * e);
}
/** Puts the energy in an element's --e, only when it changed enough to see. */
export function light(el: HTMLElement | undefined, now: number) {
  if (!el) return; const e = (calm() ? 0 : energy(now)).toFixed(2); if (el.dataset.e !== e) { el.dataset.e = e; el.style.setProperty('--e', e); }
}