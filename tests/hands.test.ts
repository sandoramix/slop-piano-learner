import { describe, expect, it } from 'vitest';
import { music, type Score } from '../src/lib/score';
import { barList, limitsOf } from '../src/lib/playable';
import { fingerAll } from '../src/lib/fingering';
import { describeMove, off, planHand, poseAtTime } from '../src/lib/hands';
import { parseMIDI } from '../src/lib/midi';
import { keyX } from '../src/lib/util';
import { readFileSync } from 'node:fs';

const limits = (sc: Score) => limitsOf(sc, { L: planHand(sc, 'L'), R: planHand(sc, 'R') });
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
    expect(p.tips.filter(t => t.down).length).toBe(chord.length);
  });
  it('the four staves of the ending go to the right hands', () => expect(sc.tracks.map(t => t.hand).join('')).toBe('RRLL'));
  it('no hand spreads wider than it can', () => { for (const h of ['L', 'R'] as const) for (const f of planHand(sc, h).frames) { const x = f.pose.tips.map(t => t.x); expect(Math.max(...x) - Math.min(...x)).toBeLessThan(11); } });
});
describe('left hand of the Ukrainian anthem', () => {
  const sc = parseMIDI(new Uint8Array(readFileSync('static/songs/anthem-of-ukraine.mid'))); fingerAll(sc);
  it('octaves go from the little finger to the thumb and back', () => {
    const l = sc.notes.filter(n => n.hand === 'L');
    for (let i = 1; i < l.length; i++) if (Math.abs(l[i].midi - l[i - 1].midi) === 12) expect([l[i].f, l[i - 1].f].sort()).toEqual([1, 5]);
  });
  it('has nothing two hands cannot play', () => expect(limits(sc)).toEqual([]));
});
describe('sharing between the hands', () => {
  const both = (R: string, L: string) => { const sc = music({ R, L, bpm: 60 }); fingerAll(sc); return sc; };
  const keys = (sc: Score, h: string) => sc.notes.filter(n => n.hand === h).map(n => n.midi);
  it('one hand takes a key written for both', () => { const sc = both('C4+E4+G4', 'C3+G3+C4'); expect(keys(sc, 'L').length + keys(sc, 'R').length).toBe(6); expect(new Set([...keys(sc, 'L')].filter(k => keys(sc, 'R').includes(k))).size).toBe(0); });
  it('hands come out from between each other', () => { const sc = both('C4+G4+C5', 'E3+E4'); expect(Math.max(...keys(sc, 'L'))).toBeLessThan(Math.min(...keys(sc, 'R'))); });
  it('the other hand helps with a chord that is too wide', () => { const sc = both('C5+E5', 'C3+G3+C5'); expect(limits(sc)).toEqual([]); });
  it('leaves a hand that crosses over the other alone', () => { const sc = both('E3 C5+E5', 'C5+E5 C3'); expect(sc.notes.filter(n => n.t < 0.1 && n.hand === 'L').map(n => n.midi)).toEqual([72, 76]); });
  it('keeps the hands of a lesson', () => { const sc = music({ R: 'C4', L: 'C4' }); fingerAll(sc, false); expect(sc.notes.map(n => n.hand).sort()).toEqual(['L', 'R']); });
});
describe('places two hands cannot play', () => {
  const of = (R: string, L: string, bpm = 60) => { const sc = music({ R, L, bpm }); fingerAll(sc); return limits(sc).map(l => [l.kind, l.hand, ...l.bars]); };
  it('a chord wider than a hand', () => expect(of('G4+B4+D5+F5+A5', 'C2+E3+G3')).toEqual([['wide', 'L', 1]]));
  it('more keys than two hands have fingers', () => expect(of('C5+E5+G5+C6+E6+G6+C7', 'C2+E2+G2+C3+E3+G3+C4').some(l => l[0] === 'many')).toBe(true));
  it('a jump with no time for it', () => { const sc = music({ L: 'C2:s C7', bpm: 130 }); fingerAll(sc, false); expect(limits(sc).map(l => l.kind)).toEqual(['far']); });
  it('ordinary music is fine', () => expect(of('E4 F4 G4 A4', 'C3+E3+G3:w')).toEqual([]));
  it('lists bars shortly', () => { expect(barList([3])).toBe('Bar 3'); expect(barList([1, 2, 3, 7, 9, 10])).toBe('Bars 1 to 3, 7, 9, 10'); });
});
