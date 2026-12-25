import { describe, expect, it } from 'vitest';
import { music } from '../src/lib/score';
import { fingerAll } from '../src/lib/fingering';
import { describeMove, off, planHand, poseAtTime } from '../src/lib/hands';
import { parseMIDI } from '../src/lib/midi';
import { keyX } from '../src/lib/util';
import { readFileSync } from 'node:fs';

const up = (notes: string, hand: 'R' | 'L') => {
  const sc = music({ [hand]: notes }); fingerAll(sc); return { sc, f: sc.notes.map(n => n.f).join('') };
};
describe('computed fingering matches the textbook', () => {
  it.each([
    ['C major', 'C4 D4 E4 F4 G4 A4 B4 C5', '12312345'],
    ['G major', 'G4 A4 B4 C5 D5 E5 F#5 G5', '12312345'],
    ['D major', 'D4 E4 F#4 G4 A4 B4 C#5 D5', '12312345'],
    ['F major', 'F4 G4 A4 Bb4 C5 D5 E5 F5', '12341234'],
    ['Bb-ish black start', 'E4 F#4 G#4 A4 B4 C#5 D#5 E5', '12312345'],
    ['five fingers', 'C4 D4 E4 F4 G4 F4 E4 D4 C4', '123454321'],
    ['C down', 'C5 B4 A4 G4 F4 E4 D4 C4', '54321321'],
  ])('%s right hand', (_n, notes, want) => expect(up(notes, 'R').f).toBe(want));
  it.each([
    ['C major', 'C3 D3 E3 F3 G3 A3 B3 C4', '54321321'],
    ['C down', 'C4 B3 A3 G3 F3 E3 D3 C3', '12312345'],
  ])('%s left hand', (_n, notes, want) => expect(up(notes, 'L').f).toBe(want));
});
describe('hand positions', () => {
  it('a five-finger tune is one position', () => {
    const { sc } = up('E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4', 'R'); const p = planHand(sc, 'R');
    expect(p.segs.length).toBe(1); expect(p.moves).toEqual([]);
  });
  it('a scale passes the thumb once', () => {
    const { sc } = up('C4 D4 E4 F4 G4 A4 B4 C5', 'R'); const p = planHand(sc, 'R');
    expect(p.moves.map(m => m.kind)).toEqual(['under']); expect(p.moves[0].to.midi).toBe(65); expect(p.moves[0].keys).toBeGreaterThan(1);
  });
  it('coming down, finger 3 goes over', () => {
    const { sc } = up('C5 B4 A4 G4 F4 E4 D4 C4', 'R');
    expect(planHand(sc, 'R').moves.map(m => m.kind)).toEqual(['over']);
  });
  it('left hand scale up crosses over the thumb', () => {
    const { sc } = up('C3 D3 E3 F3 G3 A3 B3 C4', 'L'); const p = planHand(sc, 'L');
    expect(p.moves.map(m => m.kind)).toEqual(['over']); expect(p.moves[0].keys).toBeGreaterThan(1);
  });
  it('Alberti bass and broken octaves need no travel', () => {
    expect(planHand(up('C3:e G3 E3 G3 C3 G3 E3 G3', 'L').sc, 'L').moves).toEqual([]);
    expect(planHand(up('C4/1 C5/5 C4/1 C5/5', 'R').sc, 'R').moves).toEqual([]);
  });
  it('names a jump', () => {
    const { sc } = up('C3+E3+G3 C4+E4+G4', 'L'); const m = planHand(sc, 'L').moves[0];
    expect(m.kind).toBe('jump'); expect(describeMove(m)).toBe('Jump an octave right');
  });
});
describe('a bass note held under chords that are out of reach (Prelude in C sharp minor)', () => {
  const sc = parseMIDI(new Uint8Array(readFileSync('static/songs/rachmaninoff-prelude-3-2.mid'))); fingerAll(sc);
  const plan = planHand(sc, 'L'), bass = sc.notes.filter(n => n.hand === 'L' && n.t > 1.9 && n.t < 2.1), chord = sc.notes.filter(n => n.hand === 'L' && n.t > 6.4 && n.t < 6.6);
  it('a finger stays on its key until the key comes up', () => {
    for (const h of ['L', 'R'] as const) { const p = planHand(sc, h); for (const f of p.frames) for (const n of f.notes) if (f.notes.filter(m => m.f === n.f).length === 1) expect(Math.abs(poseAtTime(p, off(n) - 0.02)!.tips[n.f - 1].x - keyX(n.midi))).toBeLessThan(0.8); }
  });
  it('every note has a finger', () => expect(sc.notes.filter(n => !n.f)).toEqual([]));
  it('the hand lets go of the bass and is on the chord in time', () => {
    for (const n of bass) { expect(off(n)).toBeLessThan(chord[0].t); expect(off(n)).toBeGreaterThan(chord[0].t - 0.8); expect(poseAtTime(plan, off(n) - 0.05)!.tips[n.f - 1].x).toBeCloseTo(keyX(n.midi), 0); }
    const p = poseAtTime(plan, chord[0].t + 0.05)!; for (const n of chord) expect(p.tips[n.f - 1].x).toBeCloseTo(keyX(n.midi), 1);
    expect(p.tips.filter(t => t.down).length).toBe(3);
  });
  it('the four staves of the ending go to the right hands', () => expect(sc.tracks.map(t => t.hand).join('')).toBe('RRLL'));
  it('no hand spreads wider than it can', () => { for (const h of ['L', 'R'] as const) for (const f of planHand(sc, h).frames) { const x = f.pose.tips.map(t => t.x); expect(Math.max(...x) - Math.min(...x)).toBeLessThan(11); } });
});