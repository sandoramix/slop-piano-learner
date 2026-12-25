import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseMIDI, writeMIDI } from '../src/lib/midi';
import { pack, sliceBars, unpack } from '../src/lib/score';
import { fingerAll } from '../src/lib/fingering';
import { planHand, poseAtTime } from '../src/lib/hands';

const index = JSON.parse(readFileSync('static/songs/index.json', 'utf8')) as { title: string; file: string; notes: number; bars?: [number, number] }[];
describe('bundled songs', () => {
  it.each(index.map(e => [e.title, e] as const))('%s', (_t, e) => {
    let sc = parseMIDI(new Uint8Array(readFileSync('static/songs/' + e.file)));
    if (e.bars) sc = sliceBars(sc, ...e.bars);
    expect(sc.notes.length).toBe(e.notes);            // same count as the first version of the app
    fingerAll(sc);
    for (const h of ['L', 'R'] as const) {
      const p = planHand(sc, h);
      for (let t = 0; t < Math.min(sc.end, 60); t += 0.21) poseAtTime(p, t)?.tips.forEach(x => { if (!Number.isFinite(x.x)) throw new Error('bad pose at ' + t); });
    }
    const back = unpack(JSON.parse(JSON.stringify(pack(sc))));
    expect(back.notes.length).toBe(sc.notes.length); expect(back.tracks.map(t => t.hand)).toEqual(sc.tracks.map(t => t.hand));
  });
  it('writes MIDI it can read back', () => {
    const sc = parseMIDI(writeMIDI([{ midi: 60, t: 0, d: 0.5 }, { midi: 64, t: 0.5, d: 0.5 }]));
    expect(sc.notes.map(n => [n.midi, +n.t.toFixed(2)])).toEqual([[60, 0], [64, 0.5]]);
  });
});
