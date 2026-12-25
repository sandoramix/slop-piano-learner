import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/lib/curriculum';
import { music } from '../src/lib/score';
import { fingerAll } from '../src/lib/fingering';
import { planHand } from '../src/lib/hands';
import { N } from '../src/lib/util';

describe('course', () => {
  it('ids are unique', () => expect(new Set(LESSONS.map(l => l.id)).size).toBe(LESSONS.length));
  it.each(LESSONS.map(l => [l.id, l] as const))('%s', (_id, l) => {
    for (const s of l.steps) {
      if (s.k === 'quiz') expect(s.a[s.ok]).toBeTruthy();
      if (s.k === 'say') { expect(s.p.length).toBeGreaterThan(0); s.keys?.split(' ').forEach(t => expect(t).toMatch(/^[A-G][#b]?\d\/[RL][1-5]?$/)); s.keys?.split(' ').forEach(t => N(t.split('/')[0])); }
      const m = 'music' in s ? s.music : undefined; if (!m) continue;
      const sc = music(m); fingerAll(sc, false);
      const ends = (['R', 'L'] as const).map(h => sc.notes.filter(n => n.hand === h)).filter(x => x.length).map(x => Math.max(...x.map(n => n.t + n.d / 0.95)));
      if (s.k === 'play') {
        // both hands end in the last bar, and the written fingers survive
        ends.forEach(e => expect(`${s.h}: ${e > sc.measures[sc.measures.length - 1].t0}`).toBe(`${s.h}: true`));
        sc.notes.forEach(n => expect(`${s.h} ${n.m0}@${n.t.toFixed(1)}: ${n.fing ? n.f === n.fing : n.f > 0}`).toBe(`${s.h} ${n.m0}@${n.t.toFixed(1)}: true`));
        for (const h of ['R', 'L'] as const) planHand(sc, h);
      }
    }
  });
  it('the thumb-under lesson really shows a thumb passing under', () => {
    const s = LESSONS.find(l => l.id === 'cscale')!.steps[1]; if (s.k !== 'play') throw 0;
    const sc = music(s.music); fingerAll(sc, false); expect(planHand(sc, 'R').moves.map(m => m.kind)).toEqual(['under', 'over']);
  });
});
