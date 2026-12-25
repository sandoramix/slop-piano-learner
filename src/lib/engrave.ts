// Turns a score into printed-looking notation with VexFlow. MIDI has no note values, so lengths are
// rounded to sixteenths (or eighth triplets), rests filled in and held notes given a voice of their own.
import {
  Accidental, Beam, Dot, Formatter, Fraction, GhostNote, Renderer, Stave, StaveConnector, StaveNote, StaveTie, Stem, Tuplet, Voice,
  type StemmableNote,
} from 'vexflow/bravura';
import type { Note, Score } from './score';
import type { Hand } from './util';

export const fontsReady = () => Promise.all([document.fonts.load('30px Bravura'), document.fonts.load('12px Academico')]).then(() => document.fonts.ready);

// ---------- spelling ----------
const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'], LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = [3, 0, 4, 1, 5, 2, 6], FLATS = [6, 2, 5, 1, 4, 0, 3];
export const KEY_NAMES = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];   // -7 .. 7 fifths
export function estimateKey(sc: Score): number {
  const w = new Array(12).fill(0); sc.notes.forEach(n => { w[n.m0 % 12] += Math.min(2, n.d) + 0.05; });
  const all = w.reduce((a, b) => a + b, 0); let best = 0, bs = -1;
  for (let k = -6; k <= 6; k++) {
    const tonic = ((k * 7) % 12 + 12) % 12, s = LETTER_PC.reduce((a, i) => a + w[(tonic + i) % 12], 0) - Math.abs(k) * 0.002 * all;   // simpler signature on ties
    if (s > bs) { bs = s; best = k; }
  }
  return best;
}
export function spell(midi: number, k: number): { key: string; step: number } {
  const sig = [0, 0, 0, 0, 0, 0, 0]; if (k > 0) SHARPS.slice(0, k).forEach(l => { sig[l] = 1; }); if (k < 0) FLATS.slice(0, -k).forEach(l => { sig[l] = -1; });
  const c = LETTER_PC.map((pc, li) => ({ li, a: ((midi % 12 - pc + 18) % 12) - 6 })).filter(x => Math.abs(x.a) <= 1);
  const p = c.find(x => x.a === sig[x.li]) ?? c.find(x => x.a === 0) ?? c.find(x => x.a === (k >= 0 ? 1 : -1)) ?? c[0];
  const oct = Math.round((midi - p.a - LETTER_PC[p.li]) / 12) - 1;
  return { key: `${LETTERS[p.li]}${p.a === 1 ? '#' : p.a === -1 ? 'b' : ''}/${oct}`, step: oct * 7 + p.li };
}

// ---------- rhythm ----------
const Q = 12;                                                            // ticks per quarter
const VALUES: [number, string, boolean][] = [[48, 'w', false], [36, 'h', true], [24, 'h', false], [18, 'q', true], [12, 'q', false], [9, '8', true], [6, '8', false], [3, '16', false]];
interface Ev { at: number; end: number; notes: Note[] }
export interface Item { at: number; len: number; dur: string; dot: boolean; notes: Note[] | null; tie: boolean; trip: boolean }   // tie = continues the item before
function split(at: number, len: number, notes: Note[] | null, out: Item[]) {
  let tie = false;
  while (len >= 3) {
    const [v, dur, dot] = VALUES.find(x => x[0] <= len && (x[0] <= 12 || at % 12 === 0 || x[0] === 18 || x[0] === 12))!;
    out.push({ at, len: v, dur, dot, notes, tie, trip: false }); at += v; len -= v; tie = !!notes;
  }
}
/** One voice of one bar, gap-free. bar = length in ticks. */
export function fillVoice(evs: Ev[], bar: number, trips: Set<number>): Item[] {
  const out: Item[] = []; let c = 0, i = 0;
  while (c < bar) {
    const beat = Math.floor(c / Q);
    if (c % Q === 0 && trips.has(beat)) {
      for (let k = 0; k < 3; k++) { const e = evs[i]?.at === c + k * 4 ? evs[i++] : null; out.push({ at: c + k * 4, len: 4, dur: '8', dot: false, notes: e?.notes ?? null, tie: false, trip: true }); }
      c += Q; continue;
    }
    let stop = i < evs.length ? evs[i].at : bar;
    const e = evs[i]?.at === c ? evs[i++] : null; if (e) stop = i < evs.length ? evs[i].at : bar;
    for (let b = beat + 1; b * Q < stop; b++) if (trips.has(b)) { stop = b * Q; break; }
    if (stop <= c) { c += 3; continue; }
    if (!e) split(c, stop - c, null, out);
    else {                                                              // short notes are usually just played detached: only long gaps become rests
      const want = Math.max(3, e.end - c), room = stop - c, len = room - want >= 6 && want < room * 0.62 ? VALUES.find(v => v[0] <= want && !v[2])![0] : room;
      split(c, len, e.notes, out); if (len < room) split(c + len, room - len, null, out);
    }
    c = stop;
  }
  return out;
}
export interface BarPlan { ticks: number; ts: [number, number]; voices: Record<Hand, Item[][]> }
export function planBars(sc: Score): BarPlan[] {
  let ni = 0;
  return sc.measures.map((m, mi) => {
    const last = mi === sc.measures.length - 1, beats = sc.beats.filter(b => b.t >= m.t0 - 1e-3 && b.t < m.t1 - 1e-3).length || 4;
    const ts = m.ts ?? [beats, 4] as [number, number];
    let ticks = ts[0] * 4 / ts[1] * Q;
    if (mi === 0 && sc.measures[1]) { const r = (m.t1 - m.t0) / (sc.measures[1].t1 - sc.measures[1].t0); if (r < 0.95) ticks = Math.max(3, Math.round(ticks * r / 3) * 3); }   // pickup
    const ns: Note[] = []; while (ni < sc.notes.length && (last || sc.notes[ni].t < m.t1 - 0.012)) ns.push(sc.notes[ni++]);
    const tk = (t: number) => (t - m.t0) / (m.t1 - m.t0) * ticks, voices = {} as BarPlan['voices'];
    for (const h of ['R', 'L'] as Hand[]) {
      const mine = ns.filter(n => (n.hand || 'R') === h), trips = new Set<number>();
      for (let b = 0; b * Q < ticks - 0.5; b++) {                         // sixteenths or triplets in this beat?
        const off = mine.map(n => tk(n.t) - b * Q).filter(x => x > -0.7 && x < Q - 0.7);
        const err = (g: number) => off.reduce((a, x) => a + Math.abs(x - Math.round(x / g) * g), 0);
        if (off.some(x => x > 2) && err(4) + 0.6 < err(3) && (b + 1) * Q <= ticks) trips.add(b);
      }
      const evs: Ev[] = [];
      for (const n of mine) {
        const raw = Math.max(0, tk(n.t)), b = Math.min(Math.floor((raw + 0.7) / Q), Math.ceil(ticks / Q) - 1), g = trips.has(b) ? 4 : 3;
        const at = Math.min(ticks - 3, b * Q + Math.min(trips.has(b) ? 8 : 9, Math.round((raw - b * Q) / g) * g)), end = Math.min(ticks, at + Math.max(3, Math.round((tk(n.t + n.d) - raw) / 3) * 3));
        const e = evs[evs.length - 1]; if (e && e.at >= at) { e.notes.push(n); e.end = Math.max(e.end, end); } else evs.push({ at, end, notes: [n] });
      }
      // notes held well past the next one go to a second voice
      const held: Ev[] = [], main: Ev[] = [];
      evs.forEach((e, i) => {
        const nx = evs[i + 1]?.at ?? ticks, long = trips.size ? [] : e.notes.filter(n => at2(n, tk) > nx + 5), prev = held[held.length - 1];
        if (long.length && i < evs.length - 1 && (!prev || prev.end <= e.at)) {
          const end = Math.min(ticks, Math.round(Math.max(...long.map(n => at2(n, tk))) / 3) * 3);
          held.push({ at: e.at, end, notes: long }); const rest = e.notes.filter(n => !long.includes(n)); if (rest.length) main.push({ at: e.at, end: Math.min(nx, e.end), notes: rest });
        } else main.push(e);
      });
      voices[h] = [fillVoice(main, ticks, trips)]; if (held.length) voices[h].push(fillVoice(held, ticks, new Set()));
    }
    return { ticks, ts, voices };
  });
}
const at2 = (n: Note, tk: (t: number) => number) => tk(n.t + n.d);

// ---------- drawing ----------
export interface Opts { fingers: boolean; clef: 'auto' | 'R' | 'L'; color: string; staves?: Hand[] }
/** Vertical plan of one line of music, in staff units: first staff line, distance between the staves, full height. */
export interface Layout { top: number; gap: number; height: number }
export interface Placed { heads: Map<Note, SVGElement[]>; bars: [number, number, number][]; xOf: Map<Note, number> }   // bars: x0, x1, index
const STEP = 11;                                                         // finger numbers of a chord are stacked this far apart
/** Top and bottom of some notes, stems included. */
function span(sns: StaveNote[]): [number, number] {
  let a = Infinity, z = -Infinity;
  for (const s of sns) { const ys = s.getYs(); a = Math.min(a, ...ys.map(y => y - 5)); z = Math.max(z, ...ys.map(y => y + 5)); if (s.hasStem()) { const t = s.getStemExtents().topY; a = Math.min(a, t); z = Math.max(z, t); } }
  return [a, z];
}
export class Engraver {
  readonly bars: BarPlan[]; readonly key: number; readonly staves: Hand[]; readonly clefs: Record<Hand, 'treble' | 'bass'>;
  private sizes: { w: number; reach: Record<Hand, [number, number]> }[] = [];     // reach: how far notes, stems and finger numbers go above and below the staff
  constructor(readonly sc: Score, readonly o: Opts) {
    this.key = sc.key ?? estimateKey(sc); this.bars = planBars(sc);
    this.staves = o.staves ?? (['R', 'L'] as Hand[]).filter(h => sc.notes.some(n => n.hand === h));
    if (!this.staves.length) this.staves = ['R'];
    const low = sc.notes.filter(n => n.hand === 'L').map(n => n.m0).sort((a, b) => a - b), med = low[low.length >> 1] ?? 48;
    this.clefs = { R: 'treble', L: o.clef === 'R' || (o.clef === 'auto' && low.length > 0 && low[0] >= 53 && med >= 60) ? 'treble' : 'bass' };
  }  private build(i: number) {
    const bp = this.bars[i], name = KEY_NAMES[this.key + 7], num = Math.max(1, Math.round(bp.ticks / 3)), heads: { note: Note; sn: StaveNote; i: number }[] = [], marks: { hand: Hand; notes: Note[]; sns: StaveNote[] }[] = [];
    const ties: StaveTie[] = [], beams: Beam[] = [], tuplets: Tuplet[] = [], byStaff = {} as Record<Hand, Voice[]>;
    for (const h of this.staves) {
      const two = bp.voices[h].length > 1, clef = this.clefs[h], at = new Map<number, { hand: Hand; notes: Note[]; sns: StaveNote[] }>();
      const vs = bp.voices[h].map((items, vi) => {
        const whole = !vi && items.every(x => !x.notes), tick: StemmableNote[] = []; let prev: StaveNote | null = null;
        const stem = two ? ((vi === 0) === (h === 'R') ? Stem.UP : Stem.DOWN) : 0;
        if (whole) tick.push(new StaveNote({ keys: [clef === 'treble' ? 'd/5' : 'f/3'], duration: 'wr', clef, alignCenter: true } as any));
        else for (const it of items) {
          if (!it.notes) {
            if (vi) { tick.push(new GhostNote({ duration: it.dur, dots: it.dot ? 1 : 0 }) as unknown as StemmableNote); prev = null; continue; }
            const r = new StaveNote({ keys: [clef === 'treble' ? 'b/4' : 'd/3'], duration: it.dur + 'r', dots: it.dot ? 1 : 0, clef });
            if (it.dot) Dot.buildAndAttach([r], { all: true }); tick.push(r); prev = null; continue;
          }
          const seen = new Set<number>(), ns = it.notes.slice().sort((x, y) => x.m0 - y.m0).filter(n => !seen.has(n.m0) && seen.add(n.m0));
          const sn: StaveNote = new StaveNote({ keys: ns.map(n => spell(n.m0, this.key).key), duration: it.dur, dots: it.dot ? 1 : 0, clef, ...(stem ? { stemDirection: stem } : { autoStem: true }) });
          if (it.dot) Dot.buildAndAttach([sn], { all: true });
          if (this.o.fingers && !it.tie) { const e = at.get(it.at) ?? { hand: h, notes: [], sns: [] }; e.notes.push(...ns.filter(n => n.f)); e.sns.push(sn); at.set(it.at, e); }
          if (it.tie && prev) { const idx = ns.map((_, k) => k); ties.push(new StaveTie({ firstNote: prev, lastNote: sn, firstIndexes: idx, lastIndexes: idx })); }
          ns.forEach((note, k) => heads.push({ note, sn, i: k })); prev = sn; tick.push(sn);
        }
        items.forEach((it, k) => { if (it.trip && k + 2 < items.length && it.at % Q === 0) tuplets.push(new Tuplet(tick.slice(k, k + 3), { numNotes: 3, notesOccupied: 2, location: this.o.fingers && h === 'R' ? -1 : 1 })); });
        const v = new Voice({ numBeats: num, beatValue: 16 }).setMode(Voice.Mode.SOFT).addTickables(tick);
        const comp = bp.ts[1] === 8 && bp.ts[0] % 3 === 0;
        beams.push(...Beam.generateBeams(tick.filter(t => t instanceof StaveNote), { groups: [comp ? new Fraction(3, 8) : new Fraction(1, 4)], ...(stem ? { stemDirection: stem } : {}) }));
        return v;
      });
      Accidental.applyAccidentals(vs, name); byStaff[h] = vs; marks.push(...at.values());
    }
    const f = new Formatter(); this.staves.forEach(h => f.joinVoices(byStaff[h]));
    return { f, byStaff, all: this.staves.flatMap(h => byStaff[h]), heads, marks, ties, beams, tuplets };
  }
  private size(i: number) {
    if (this.sizes[i]) return this.sizes[i];
    const b = this.build(i), w = Math.max(70, b.f.preCalculateMinTotalWidth(b.all) * 1.25 + 34), reach = {} as Record<Hand, [number, number]>;
    b.f.format(b.all, w); const st = new Stave(0, 0, w + 60), y0 = st.getYForLine(0), y1 = st.getYForLine(4);
    b.all.forEach(v => v.getTickables().forEach(t => t.setStave(st))); b.beams.forEach(x => x.postFormat());
    for (const h of this.staves) {
      let up = 0, down = 0; const see = (a: number, z: number) => { up = Math.max(up, y0 - a); down = Math.max(down, z - y1); };
      b.byStaff[h].forEach(v => v.getTickables().forEach(t => { if (t instanceof StaveNote && !t.isRest()) see(...span([t])); }));
      if (b.tuplets.length) { if (this.o.fingers && h === 'R') down += 18; else up += 18; }
      b.marks.forEach(m => { if (m.hand === h && m.notes.length) { const [a, z] = span(m.sns), n = new Set(m.notes.map(x => x.m0)).size * STEP + 4; if (h === 'R') see(Math.min(a, y0) - n, z); else see(a, Math.max(z, y1) + n); } });
      reach[h] = [up, down];
    }
    return (this.sizes[i] = { w, reach });
  }
  width(i: number) { return this.size(i).w; }
  /** Room this line needs, measured from its own notes. */
  layout([a, b]: [number, number]): Layout {
    const max = (h: Hand, k: 0 | 1) => { let m = 0; for (let i = a; i <= b; i++) m = Math.max(m, this.size(i).reach[h][k]); return m; };
    const first = this.staves[0], last = this.staves[this.staves.length - 1], top = 6 + Math.max(20, max(first, 0));
    const gap = this.staves.length > 1 ? 40 + Math.max(38, max(first, 1) + max(last, 0) + 8) : 0;
    return { top, gap, height: top + gap + 40 + 6 + Math.max(10, max(last, 1)) };
  }
  private head(first: boolean) { return 48 + Math.abs(this.key) * 11 + (first ? 28 : 0); }
  /** Break the piece into lines that fit `avail` staff units. */
  lines(avail: number): [number, number][] {
    const out: [number, number][] = [];
    for (let m = 0; m < this.bars.length;) {
      let w = this.head(m === 0) + this.width(m), e = m + 1;
      while (e < this.bars.length && w + this.width(e) <= avail) w += this.width(e++);
      out.push([m, e - 1]); m = e;
    }
    return out;
  }
  draw(el: HTMLDivElement, [a, b]: [number, number], widthPx: number, scale: number, lay: Layout, heightPx: number): Placed {
    el.replaceChildren();
    const r = new Renderer(el, Renderer.Backends.SVG); r.resize(widthPx, heightPx); const top = lay.top;
    const g = r.getContext(); g.scale(scale, scale); g.setFillStyle(this.o.color); g.setStrokeStyle(this.o.color);
    const total = widthPx / scale - 12, head = this.head(a === 0), idx = Array.from({ length: b - a + 1 }, (_, k) => a + k);
    const sum = idx.reduce((s, i) => s + this.width(i), 0), room = total - head, k = b === this.bars.length - 1 ? Math.min(room / sum, 1.5) : room / sum;   // a short last line is not stretched
    const out: Placed = { heads: new Map(), bars: [], xOf: new Map() }; let x = 6;
    for (const i of idx) {
      const w = this.width(i) * k + (i === a ? head : 0), bp = this.bars[i], built = this.build(i);
      const staves = this.staves.map((h, si) => {
        const s = new Stave(x, top + si * lay.gap - 40, w);          // VexFlow leaves 40 units above the first line
        if (i === a) { s.addClef(this.clefs[h]); if (this.key) s.addKeySignature(KEY_NAMES[this.key + 7]); }
        if (i === 0) s.addTimeSignature(`${bp.ts[0]}/${bp.ts[1]}`);
        if (i === this.bars.length - 1) s.setEndBarType(3);
        return s;
      });
      const start = Math.max(...staves.map(s => s.getNoteStartX())); staves.forEach(s => { s.setNoteStartX(start); s.setContext(g).draw(); });
      if (staves.length > 1) {
        if (i === a) for (const t of ['brace', 'singleLeft']) new StaveConnector(staves[0], staves[1]).setType(t as any).setContext(g).draw();
        new StaveConnector(staves[0], staves[1]).setType(i === this.bars.length - 1 ? 'boldDoubleRight' : 'singleRight').setContext(g).draw();
      }
      built.f.format(built.all, Math.max(20, x + w - start - 16));
      this.staves.forEach((h, si) => built.byStaff[h].forEach(v => v.draw(g, staves[si])));
      [...built.beams, ...built.ties, ...built.tuplets].forEach(e => e.setContext(g).draw());
      for (const m of built.marks) {                                     // finger numbers: outside the notes, above the right hand and below the left
        const seen = new Set<number>(), ns = m.notes.filter(n => !seen.has(n.m0) && seen.add(n.m0)).sort((p, q) => (m.hand === 'R' ? p.m0 - q.m0 : q.m0 - p.m0)); if (!ns.length) continue;
        const [hi, lo] = span(m.sns), st = staves[this.staves.indexOf(m.hand)], cx = m.sns[0].getAbsoluteX() + 6;
        g.save(); g.setFont('Onest Variable', 10, 650);
        ns.forEach((n, k) => { const t = String(n.f); g.fillText(t, cx - g.measureText(t).width / 2, m.hand === 'R' ? Math.min(hi, st.getYForLine(0)) - 5 - k * STEP : Math.max(lo, st.getYForLine(4)) + 13 + k * STEP); });
        g.restore();
      }
      g.save(); g.setFont('Academico', 9); g.fillText(String(i + 1), x + (i === a ? 0 : 3), top - 7); g.restore();
      for (const { note, sn, i: hi } of built.heads) {
        const e = sn.noteHeads[hi]?.getSVGElement?.(); if (e) { const l = out.heads.get(note) ?? []; l.push(e as SVGElement); out.heads.set(note, l); }
        if (!out.xOf.has(note)) out.xOf.set(note, (sn.getAbsoluteX() + 6) * scale);
      }
      out.bars.push([x * scale, (x + w) * scale, i]); x += w;
    }
    return out;
  }
}
