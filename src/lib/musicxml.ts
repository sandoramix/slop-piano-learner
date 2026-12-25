// MusicXML reader. Repeats and endings are unrolled, ties joined, tempo changes followed.
// D.C./D.S./coda jumps are not.
import { unzipSync, strFromU8 } from 'fflate';
import { finalize, type Beat, type Score, type TrackHand } from './score';
import { lb } from './util';

const txt = (el: Element | null) => (el ? (el.textContent ?? '').trim() : '');
const kids = (el: Element, nm: string) => [...el.children].filter(c => c.nodeName === nm);
const kid = (el: Element | null, nm: string) => (el ? [...el.children].find(c => c.nodeName === nm) ?? null : null);
const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

interface XEvent { pos: number; dur: number; midi: number; fing: number; staff: number; tieStart: boolean; tieStop: boolean }
interface XMeasure {
  events: XEvent[]; tempos: { pos: number; bpm: number }[]; fwd: boolean; bwd: boolean; ending: number[] | null;
  div: number; len: number; implicit: boolean; ts: { num: number; den: number }; fifths?: number;
}
interface Bar { len: number; fwd: boolean; bwd: boolean; ending: number[] | null; tempos: { pos: number; bpm: number }[]; ts: { num: number; den: number } }

function parseXMLPart(partEl: Element): XMeasure[] {
  const out: XMeasure[] = []; let div = 1, ts = { num: 4, den: 4 }, ending: number[] | null = null;
  for (const me of kids(partEl, 'measure')) {
    const m: XMeasure = { events: [], tempos: [], fwd: false, bwd: false, ending, div: 1, len: 0,
                implicit: me.getAttribute('implicit') === 'yes', ts };
    let cur = 0, max = 0, lastPos = 0, endStop = false;
    for (const c of me.children) {
      const nm = c.nodeName;
      if (nm === 'attributes') {
        const key = kid(c, 'key'); if (key) m.fifths = parseInt(txt(kid(key, 'fifths'))) || 0;
        const d = kid(c, 'divisions'); if (d) div = parseInt(txt(d)) || div;
        const t = kid(c, 'time');
        if (t) { const b = parseInt(txt(kid(t, 'beats'))), bt = parseInt(txt(kid(t, 'beat-type'))); if (b && bt) ts = { num: b, den: bt }; }
      } else if (nm === 'note') {
        if (kid(c, 'grace')) continue;
        const dur = parseInt(txt(kid(c, 'duration'))) || 0;
        const isChord = !!kid(c, 'chord');
        const pos = isChord ? lastPos : cur;
        const pit = kid(c, 'pitch');
        if (pit && !kid(c, 'cue')) {
          const step = txt(kid(pit, 'step')), alter = Math.round(parseFloat(txt(kid(pit, 'alter'))) || 0);
          const oct = parseInt(txt(kid(pit, 'octave')));
          const midi = (oct + 1) * 12 + STEP[step] + alter;
          const ties = kids(c, 'tie').map(t => t.getAttribute('type'));
          let fing = parseInt(txt(c.querySelector('notations technical fingering'))) || 0;
          if (fing < 1 || fing > 5) fing = 0;
          m.events.push({ pos, dur, midi, fing, staff: parseInt(txt(kid(c, 'staff'))) || 1,
                          tieStart: ties.includes('start'), tieStop: ties.includes('stop') });
        }
        if (!isChord) { lastPos = pos; cur = pos + dur; }
        max = Math.max(max, cur);
      } else if (nm === 'backup') { cur -= parseInt(txt(kid(c, 'duration'))) || 0; }
      else if (nm === 'forward') { cur += parseInt(txt(kid(c, 'duration'))) || 0; max = Math.max(max, cur); }
      else if (nm === 'direction' || nm === 'sound') {
        const snd = nm === 'sound' ? c : c.querySelector('sound');
        const tp = snd ? parseFloat(snd.getAttribute('tempo') ?? '') : 0;
        if (tp > 0) m.tempos.push({ pos: cur, bpm: tp });
      } else if (nm === 'barline') {
        const rp = kid(c, 'repeat');
        if (rp) { if (rp.getAttribute('direction') === 'forward') m.fwd = true; else m.bwd = true; }
        const en = kid(c, 'ending');
        if (en) {
          if (en.getAttribute('type') === 'start') {
            ending = (en.getAttribute('number') || '1').split(/[,\s]+/).map(Number).filter(Boolean);
            m.ending = ending;
          } else endStop = true;
        }
      }
    }
    m.div = div; m.ts = { ...ts };
    m.len = m.implicit ? max / div : Math.max(ts.num * 4 / ts.den, max / div);
    if (endStop) ending = null;
    out.push(m);
  }
  return out;
}

function unfold(mm: Bar[]): number[] {
  const order: number[] = []; let i = 0, start = 0, pass = 1, guard = 0;
  const bwdDone = new Set<number>(), fwdSeen = new Set<number>();
  while (i < mm.length && guard++ < 20000) {
    const m = mm[i];
    if (m.ending && !m.ending.includes(pass)) { i++; continue; }
    if (m.fwd && !fwdSeen.has(i)) { fwdSeen.add(i); start = i; pass = 1; }
    order.push(i);
    if (m.bwd) {
      if (!bwdDone.has(i)) { bwdDone.add(i); pass++; i = start; continue; }
      start = i + 1; pass = 1;
    }
    if (m.ending && !(mm[i + 1] && mm[i + 1].ending)) { start = i + 1; pass = 1; }
    i++;
  }
  return order;
}

export function parseMusicXML(xml: string): Score {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Could not read XML');
  const root = doc.documentElement;
  if (root.nodeName !== 'score-partwise') throw new Error('Unsupported MusicXML (need score-partwise)');
  const title = txt(doc.querySelector('work-title')) || txt(doc.querySelector('movement-title')) || '';
  const names: Record<string, string> = {};
  doc.querySelectorAll('part-list > score-part').forEach(sp => { names[sp.getAttribute('id') ?? ''] = txt(sp.querySelector('part-name')); });
  const parts = kids(root, 'part').map(p => ({ id: p.getAttribute('id') ?? '', measures: parseXMLPart(p) }));
  if (!parts.length) throw new Error('No parts in file');
  const n = Math.min(...parts.map(p => p.measures.length));
  const mm: Bar[] = [];
  for (let k = 0; k < n; k++) {
    const m: Bar = { len: 0, fwd: false, bwd: false, ending: null, tempos: [], ts: parts[0].measures[k].ts };
    parts.forEach(p => {
      const pm = p.measures[k];
      m.len = Math.max(m.len, pm.len); m.fwd = m.fwd || pm.fwd; m.bwd = m.bwd || pm.bwd;
      m.ending = m.ending || pm.ending;
      pm.tempos.forEach(t => m.tempos.push({ pos: t.pos / pm.div, bpm: t.bpm }));
    });
    mm.push(m);
  }
  const order = unfold(mm);
  let q = 0; const ms: { k: number; q0: number; len: number }[] = [];
  order.forEach(k => { ms.push({ k, q0: q, len: mm[k].len }); q += mm[k].len; });
  // tempo map (quarter-note positions -> seconds)
  const tev: { q: number; bpm: number }[] = [];
  ms.forEach(o => mm[o.k].tempos.forEach(t => tev.push({ q: o.q0 + t.pos, bpm: t.bpm })));
  tev.sort((a, b) => a.q - b.q);
  const segs = [{ q: 0, sec: 0, bpm: 120 }];
  tev.forEach(ev => {
    const l = segs[segs.length - 1];
    if (ev.q <= l.q + 1e-9) l.bpm = ev.bpm;
    else segs.push({ q: ev.q, sec: l.sec + (ev.q - l.q) * 60 / l.bpm, bpm: ev.bpm });
  });
  const secAt = (qq: number) => { let i = lb(segs, qq + 1e-9, s => s.q) - 1; if (i < 0) i = 0; const s = segs[i]; return s.sec + (qq - s.q) * 60 / s.bpm; };
  // notes
  interface XNote { midi: number; sq: number; eq: number; tr: number; fing: number; t: number; d: number }
  const trackIdx: Record<string, number> = {}, trk: { pi: number; staff: number }[] = [], open: Record<string, XNote> = {}, notes: XNote[] = [];
  ms.forEach(o => parts.forEach((p, pi) => {
    const m = p.measures[o.k];
    m.events.forEach(e => {
      const aq = o.q0 + e.pos / m.div, dq = e.dur / m.div;
      const key = pi + ':' + e.staff;
      if (!(key in trackIdx)) { trackIdx[key] = trk.length; trk.push({ pi, staff: e.staff }); }
      const ok = key + ':' + e.midi;
      let nt: XNote;
      if (e.tieStop && open[ok]) { nt = open[ok]; nt.eq = aq + dq; }
      else { nt = { midi: e.midi, sq: aq, eq: aq + dq, tr: trackIdx[key], fing: e.fing, t: 0, d: 0 }; notes.push(nt); }
      if (e.tieStart) open[ok] = nt; else delete open[ok];
    });
  }));
  notes.forEach(nt => { nt.t = secAt(nt.sq); nt.d = Math.max(0.06, secAt(nt.eq) - nt.t); });
  const staffCount: Record<number, number> = {};
  trk.forEach(t => { staffCount[t.pi] = (staffCount[t.pi] || 0) + 1; });
  const tracks = trk.map(t => {
    let nm = names[parts[t.pi].id] || ('Part ' + (t.pi + 1));
    if (staffCount[t.pi] > 1) nm += t.staff === 1 ? ' – right hand' : t.staff === 2 ? ' – left hand' : ' – staff ' + t.staff;
    const hand: TrackHand | undefined = staffCount[t.pi] > 1 ? (t.staff === 1 ? 'R' : t.staff === 2 ? 'L' : undefined) : undefined;
    return { name: nm, hand };
  });
  const measures = ms.map(o => ({ t0: secAt(o.q0), t1: secAt(o.q0 + o.len), ts: [mm[o.k].ts.num, mm[o.k].ts.den] as [number, number] }));
  const beats: Beat[] = [];
  ms.forEach(o => {
    const ts = mm[o.k].ts;
    const bq = (ts.den === 8 && ts.num % 3 === 0 && ts.num > 3) ? 1.5 : 4 / ts.den;
    for (let j = 0; j * bq < o.len - 1e-6; j++) beats.push({ t: secAt(o.q0 + j * bq), strong: j === 0 });
  });
  const key = parts[0].measures.find(m => m.fifths !== undefined)?.fifths;
  return finalize({ title, key, tracks, notes, measures, beats });
}

/** .mxl is a zip holding the score plus a container file that names it. */
export function readMXL(u8: Uint8Array): string {
  const files = unzipSync(u8, { filter: f => /\.(xml|musicxml)$/i.test(f.name) });
  const cont = files['META-INF/container.xml'];
  const named = cont && /full-path="([^"]+)"/.exec(strFromU8(cont))?.[1];
  const root = named && files[named] ? named : Object.keys(files).find(n => !n.startsWith('META-INF'));
  if (!root) throw new Error('No score inside mxl');
  return strFromU8(files[root]);
}
