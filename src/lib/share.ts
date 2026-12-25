// Which hand takes a key. The file decides, except where that cannot be played: a chord wider than a hand, the
// same key in both hands, hands stuck between each other's fingers, or a jump no arm can make in time. There
// the other hand helps when it can.
import { REACH } from './hands';
import { GROUP, keyX, type Hand } from './util';
import type { Note } from './score';

const mid = (k: number[]) => (keyX(Math.min(...k)) + keyX(Math.max(...k))) / 2;
export const spanOf = (k: number[]) => keyX(Math.max(...k)) - keyX(Math.min(...k));
/** Keys of one hand lie between keys of the other. */
export const tangled = (a: number[], b: number[]) => a.length > 0 && b.length > 0 && Math.min(...a) < Math.max(...b) && Math.min(...b) < Math.max(...a);
/** Too far for the time: about two octaves in an eighth of a second is the most a hand can do. */
export const tooFar = (keys: number, seconds: number) => keys >= 4 && seconds < 0.04 + 0.0065 * keys;
const HANDS: Hand[] = ['L', 'R'], other = (h: Hand): Hand => (h === 'L' ? 'R' : 'L');

/** Changes `hand` where needed and lets go of notes the other hand needs out of the way. Gives back the notes that moved. */
export function shareHands(notes: Note[]): Set<Note> {
  const moved = new Set<Note>(), held: Record<Hand, Note[]> = { L: [], R: [] }, last: Record<Hand, { x: number; t: number } | null> = { L: null, R: null };
  for (let i = 0; i < notes.length;) {
    let j = i; const t = notes[i].t; while (j < notes.length && notes[j].t - t <= GROUP) j++;
    const now = notes.slice(i, j).filter(n => n.hand); i = j; if (!now.length) continue;
    const keys = [...new Set(now.map(n => n.m0))].sort((a, b) => a - b), at = keys.map(k => now.filter(n => n.m0 === k));
    for (const h of HANDS) held[h] = held[h].filter(n => n.t + (n.hold ?? n.d) > t + 0.06);
    const trouble = (as: Hand[]) => {
      const mine = { L: keys.filter((_, k) => as[k] === 'L'), R: keys.filter((_, k) => as[k] === 'R') }; let c = 0;
      for (const h of HANDS) {
        const ks = mine[h]; if (!ks.length) continue;
        if (ks.length > 5) c += 12 * (ks.length - 5);
        if (spanOf(ks) > REACH) c += 12 + spanOf(ks) - REACH;
        if (last[h] && tooFar(Math.abs(mid(ks) - last[h].x), t - last[h].t)) c += 5;
        if (tangled(ks, held[other(h)].map(n => n.m0))) c += 3;
      }
      return tangled(mine.L, mine.R) ? c + 8 : c;
    };
    const cost = (as: Hand[]) => {
      let c = trouble(as);
      at.forEach((ns, k) => { if (!ns.some(n => n.hand === as[k])) c += ns.some(n => n.fing) ? 8 : 2.5; });
      for (const h of HANDS) { const ks = keys.filter((_, k) => as[k] === h); if (ks.length && last[h]) c += 0.15 * Math.min(20, Math.abs(mid(ks) - last[h].x)); }
      return c;
    };
    if (keys.length === 1 && now.length === 1 && trouble([now[0].hand as Hand])) { const o = other(now[0].hand as Hand); if (cost([o]) < cost([now[0].hand as Hand])) { now[0].hand = o; moved.add(now[0]); } }
    const both = at.some(ns => ns.some(n => n.hand !== ns[0].hand)), as = (h: Hand) => at.map(ns => (ns.some(n => n.hand === h) ? h : other(h)));
    let best = as('R');
    if (now.every(n => n.fing)) best = []; // printed fingers: whoever wrote them chose the hands too
    else if (both || trouble(best)) for (const c of [as('L'), ...Array.from({ length: keys.length + 1 }, (_, s) => keys.map((_, k): Hand => (k < s ? 'L' : 'R')))]) if (cost(c) < cost(best) - 1e-9) best = c;
    at.forEach((ns, k) => ns.forEach(n => { if (best[k] && n.hand !== best[k]) { n.hand = best[k]; moved.add(n); } }));
    for (const h of HANDS) {
      const ks = keys.filter((_, k) => at[k].some(n => n.hand === h)), o = other(h); if (!ks.length) continue;
      const cross = tangled(ks, held[o].map(n => n.m0));
      // the other hand gives way: from the key itself, and from keys on this hand's side
      for (const n of held[o]) if (ks.includes(n.m0) || (cross && (h === 'R' ? n.m0 > ks[0] : n.m0 < ks[ks.length - 1]))) n.hold = Math.max(0.05, t - n.t - 0.03);
      last[h] = { x: mid(ks), t };
    }
    for (const h of HANDS) held[h] = held[h].filter(n => n.t + (n.hold ?? n.d) > t).concat(now.filter(n => n.hand === h));
  }
  return moved;
}