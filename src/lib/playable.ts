// Places two hands cannot play as written: the song page and the player say so instead of pretending.
import { REACH, type HandPlan } from './hands';
import { barAt, type Score } from './score';
import { spanOf, tangled, tooFar } from './share';
import { GROUP, type Hand } from './util';

export type LimitKind = 'wide' | 'many' | 'far' | 'tangled';
/** One kind of trouble and the bars (from 1) where it happens. */
export interface Limit { kind: LimitKind; hand: Hand; bars: number[] }
export const LIMIT_TEXT: Record<LimitKind, string> = {
  wide: 'Wider than a hand. Roll it from the lowest key up, with the pedal down.',
  many: 'More keys than fingers. Leave some out, or let a second person help.',
  far: 'The hand has no time to get there. Slow down, leave a note out, or let a second person help.',
  tangled: 'The hands sit between each other’s fingers. Let go early and hold the sound with the pedal.',
};
export function limitsOf(sc: Score, plans: Record<Hand, HandPlan>): Limit[] {
  const found = new Map<string, Limit>();
  const add = (kind: LimitKind, hand: Hand, t: number) => {
    const bar = barAt(sc, t) + 1, k = kind + hand; let l = found.get(k); if (!l) found.set(k, (l = { kind, hand, bars: [] })); if (!l.bars.includes(bar)) l.bars.push(bar);
  };
  const chords: Record<Hand, Map<number, number[]>> = { L: new Map(), R: new Map() };
  for (const hand of ['R', 'L'] as Hand[]) {
    const ns = sc.notes.filter(n => n.hand === hand);
    for (let i = 0; i < ns.length;) {
      let j = i; while (j < ns.length && ns[j].t - ns[i].t <= GROUP) j++;
      const keys = [...new Set(ns.slice(i, j).map(n => n.midi))].sort((a, b) => a - b); chords[hand].set(ns[i].t, keys);
      // a finger can take two neighbouring keys
      let fingers = 0; for (let k = 0; k < keys.length; k++) { fingers++; if (keys[k + 1] - keys[k] <= 2) k++; }
      if (fingers > 5) add('many', hand, ns[i].t); else if (spanOf(keys) > REACH) add('wide', hand, ns[i].t);
      i = j;
    }
    const f = plans[hand].frames;
    for (let i = 1; i < f.length; i++) { const dt = f[i].t - f[i - 1].t; if (tooFar(Math.abs(f[i].pose.x - f[i - 1].pose.x), dt)) add(dt < 0.1 ? 'wide' : 'far', hand, f[i].t); } // that close together it is one chord, rolled
  }
  for (const [t, r] of chords.R) for (const [u, l] of chords.L) if (Math.abs(t - u) <= GROUP) { if (tangled(r, l)) add('tangled', 'R', t); } else if (u > t) break;
  return [...found.values()].map(l => ({ ...l, bars: l.bars.sort((a, b) => a - b) }));
}
/** The same in a few words, for the line under the title while that bar plays. */
export const LIMIT_SHORT: Record<LimitKind, string> = { wide: 'roll the wide chord', many: 'more keys than fingers', far: 'jump too far in time', tangled: 'hands in each other’s way' };
/** So much of it that the file itself is suspect. */
export const doubtful = (sc: Score, limits: Limit[]) => { const bars = new Set(limits.filter(l => l.kind !== 'wide').flatMap(l => l.bars)); return bars.size > 2 && bars.size > sc.measures.length * 0.1; };
/** 1, 2, 3, 7 -> "bars 1 to 3, 7" */
export function barList(bars: number[], most = 8): string {
  const runs: [number, number][] = []; for (const b of bars) { const r = runs[runs.length - 1]; if (r && b === r[1] + 1) r[1] = b; else runs.push([b, b]); }
  const s = runs.slice(0, most).map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a} to ${b}`)).join(', ');
  return `${bars.length === 1 ? 'Bar' : 'Bars'} ${s}${runs.length > most ? ` and ${runs.length - most} more places` : ''}`;
}