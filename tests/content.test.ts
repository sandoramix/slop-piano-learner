import { describe, expect, it } from 'vitest';
import { PIECES } from '../src/lib/pieces';
import { chordNotes, PROGRESSIONS, progressionScore, rhythm, rhythmScore, SCALE_TYPES, scaleScore, sightPiece } from '../src/lib/generate';
import { simplify, type Score } from '../src/lib/score';
import { fingerAll } from '../src/lib/fingering';
import { planHand } from '../src/lib/hands';

/** Both hands must fill the same number of whole bars, or the arrangement has a typo. */
const lastEnd = (sc: Score, h: string) => Math.max(...sc.notes.filter(n => n.hand === h).map(n => n.t + n.d / 0.95));
const bar = (sc: Score, t: number) => sc.measures.findIndex(m => t <= m.t1 + 1e-6);
describe('built-in pieces', () => {
  it.each(PIECES.map(p => [p.title, p] as const))('%s: hands end together, every note fingered', (_t, p) => {
    const sc = p.make(); fingerAll(sc);
    expect(lastEnd(sc, 'R')).toBeCloseTo(sc.end, 2);
    if (sc.tracks.length > 1) expect(bar(sc, lastEnd(sc, 'L'))).toBe(sc.measures.length - 1);
    expect(sc.notes.filter(n => !n.f)).toEqual([]);
    for (const h of ['L', 'R'] as const) planHand(sc, h).frames.forEach(f => f.pose.tips.forEach(t => expect(Number.isFinite(t.x)).toBe(true)));
  });
});
describe('generators', () => {
  it('scales: every key and type, matching hands, sane fingers', () => {
    for (const t of SCALE_TYPES) for (let pc = 0; pc < 12; pc++) for (const contrary of [false, true]) for (const octaves of [1, 2]) {
      const sc = scaleScore({ type: t.id, pc, hands: 'both', octaves, contrary, bpm: 80 }); fingerAll(sc, false);
      const r = sc.notes.filter(n => n.hand === 'R'), l = sc.notes.filter(n => n.hand === 'L');
      expect(r.length).toBe(l.length);
      expect(sc.notes.every(n => n.f >= 1 && n.f <= 5)).toBe(true);
      for (const line of [r, l]) line.forEach((n, i) => { if (i && n.m0 !== line[i - 1].m0) expect(`${t.id} ${pc} ${n.hand} ${n.f !== line[i - 1].f}`).toBe(`${t.id} ${pc} ${n.hand} true`); });
      if (contrary) expect(r[0].m0 + l[0].m0).toBeGreaterThan(0);
    }
  });
  it('scales keep thumbs off black keys', () => {
    for (const type of ['major', 'minor'] as const) for (let pc = 0; pc < 12; pc++) {
      const sc = scaleScore({ type, pc, hands: 'both', octaves: 2, bpm: 80 }); fingerAll(sc, false);
      const bad = sc.notes.filter(n => n.f === 1 && [1, 3, 6, 8, 10].includes(n.m0 % 12)).map(n => `${type} ${pc} ${n.hand} ${n.m0}`);
      expect(bad).toEqual([]);
    }
  });
  it('left hand two octaves of C', () => {
    const sc = scaleScore({ type: 'major', pc: 0, hands: 'L', octaves: 2, bpm: 80 }); fingerAll(sc);
    expect(sc.notes.slice(0, 15).map(n => n.f).join('')).toBe('543213214321321');
  });
  it('sight reading at every level is playable', () => {
    for (let l = 1; l <= 10; l++) for (let k = 0; k < 25; k++) {
      const sc = sightPiece(l); fingerAll(sc);
      expect(sc.measures.length).toBe(l <= 2 ? 4 : 8);
      expect(sc.notes.every(n => n.f > 0)).toBe(true);
      const r = sc.notes.filter(n => n.hand === 'R'), lh = sc.notes.filter(n => n.hand === 'L');
      r.forEach(a => lh.forEach(b => { if (Math.abs(a.t - b.t) < 0.01) expect(a.m0).toBeGreaterThan(b.m0); }));
    }
  });
  it('chords, progressions, rhythms', () => {
    expect(chordNotes(0, 'major', 1, 60)).toEqual([64, 67, 72]); expect(chordNotes(9, 'minor', 0, 55)).toEqual([57, 60, 64]);
    for (const p of PROGRESSIONS) for (let pc = 0; pc < 12; pc++) expect(progressionScore(p.id, pc, 'broken', 80).measures.length).toBe(8);
    for (let l = 1; l <= 5; l++) for (let k = 0; k < 20; k++) { const r = rhythm(l); expect(r.beats).toBe(8); expect(rhythmScore(r, 80).measures.length).toBe(2); }
  });
  it('simplify thins out without losing the tune', () => {
    const p = PIECES.find(x => x.title.startsWith('Jingle'))!.make(); fingerAll(p);
    const e = simplify(p, 'easy'); expect(e.notes.length).toBeLessThan(p.notes.length);
    expect(e.notes.filter(n => n.tr === 0).map(n => n.m0)).toEqual(p.notes.filter(n => n.hand === 'R').map(n => n.m0));
  });
});
