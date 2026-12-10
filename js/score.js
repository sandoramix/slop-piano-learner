'use strict';
// ====================================================================
// score model: {title, tracks:[{name,color,mode}], notes:[{midi,t,d,tr,state}],
//               measures:[{t0,t1}], beats:[{t,strong}]}
// ====================================================================
function finalize(sc) {
  sc.notes = sc.notes.filter(n => n.midi >= 21 && n.midi <= 108);
  sc.notes.sort((a, b) => a.t - b.t || a.midi - b.midi);
  const used = new Set(sc.notes.map(n => n.tr));
  const remap = {}; const tracks = [];
  sc.tracks.forEach((t, i) => { if (used.has(i)) { remap[i] = tracks.length; tracks.push(t); } });
  sc.notes.forEach(n => { n.tr = remap[n.tr]; n.state = 0; n.m0 = n.midi; });
  tracks.forEach((t, i) => { t.color = PALETTE[i % PALETTE.length]; t.mode = 'play'; });
  sc.tracks = tracks;
  if (!sc.measures.length) sc.measures = [{ t0: 0, t1: Math.max(1, ...sc.notes.map(n => n.t + n.d)) }];
  sc.end = sc.measures[sc.measures.length - 1].t1;
  sc.lo = Math.min(...sc.notes.map(n => n.midi));
  sc.hi = Math.max(...sc.notes.map(n => n.midi));
  sc.maxD = Math.max(...sc.notes.map(n => n.d));
  resolveHands(sc);
  return sc;
}
// cut out bars from..to (1-based, inclusive) as a score of its own, e.g. one movement of a sonatina
function sliceBars(sc, from, to) {
  const t0 = sc.measures[from - 1].t0, t1 = sc.measures[to - 1].t1;
  const inside = t => t >= t0 - 1e-6 && t < t1 - 1e-6;
  return finalize({ title: sc.title, tracks: sc.tracks.map(t => ({ name: t.name, hand: t.hand, auto: t.auto })),
    notes: sc.notes.filter(n => inside(n.t)).map(n => ({ midi: n.m0, t: n.t - t0, d: n.d, tr: n.tr })),
    measures: sc.measures.slice(from - 1, to).map(m => ({ t0: m.t0 - t0, t1: m.t1 - t0 })),
    beats: sc.beats.filter(b => inside(b.t)).map(b => ({ t: b.t - t0, strong: b.strong })) });
}
// guess which hand each track is for (user can override in the track list)
let staffOrder = true;   // user setting: the order of two same-instrument tracks decides the hands
function resolveHands(sc) {
  const guessed = [];   // tracks whose hand came from pitch only (not a name or the file)
  sc.tracks.forEach((t, i) => {
    if (t.hand === 'R' || t.hand === 'L' || t.hand === 'split') return;
    t.auto = true;   // not from the file or the user, so it may be guessed again
    t.name = (t.name || '').replace(/\0/g, '').trim();
    const ps = sc.notes.filter(n => n.tr === i).map(n => n.midi).sort((a, b) => a - b);
    const q = f => ps[Math.min(ps.length - 1, Math.floor(ps.length * f))];
    t.med = q(0.5);
    if (/left|\bLH\b|bass|lower/i.test(t.name)) t.hand = 'L';
    else if (/right|\bRH\b|treble|upper/i.test(t.name)) t.hand = 'R';
    else {
      guessed.push(t);
      if (q(0.1) < 57 && q(0.9) > 69) t.hand = 'split';
      else t.hand = q(0.5) < 60 ? 'L' : 'R';
    }
  });
  // Two tracks of the same instrument (or two unnamed ones) are the two staves of a piano part: top one is
  // the right hand, bottom one the left, however high or low they sit. Not applied when the second track is
  // over an octave above the first, which means the file lists them the other way round.
  const [a, b] = sc.tracks;
  if (staffOrder && sc.tracks.length === 2 && guessed.length === 2 && b.med <= a.med + 12 &&
      (a.name === b.name || sc.tracks.every(t => /^Track \d+$/.test(t.name)))) {
    a.hand = 'R'; b.hand = 'L';
  }
  // Several tracks but nobody on the left: the lowest track is the left hand (a "split" track next to a
  // right-hand track would otherwise dump its high notes on top of that right hand).
  if (sc.tracks.length > 1 && guessed.length && !sc.tracks.some(t => t.hand === 'L')) {
    const low = guessed.reduce((a, b) => (b.med < a.med ? b : a));
    low.hand = 'L';
  }
}

// ---------- simple note list ----------
function parseNote(tok) {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(tok);
  if (!m) return null;
  const base = {C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1].toUpperCase()];
  return (parseInt(m[3]) + 1) * 12 + base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
function simpleScore(title, str) {
  const arr = str.trim().split(/[\s,|]+/).filter(Boolean).map(t => {
    const n = parseNote(t); if (n === null || n < 21 || n > 108) throw new Error('Bad note: ' + t); return n; });
  if (!arr.length) throw new Error('No notes');
  const step = 0.6;
  const notes = arr.map((m, i) => ({ midi: m, t: i * step, d: step * 0.9, tr: 0 }));
  const measures = [], beats = [];
  for (let i = 0; i < arr.length; i += 4) measures.push({ t0: i * step, t1: (i + 4) * step });
  for (let i = 0; i < arr.length; i++) beats.push({ t: i * step, strong: i % 4 === 0 });
  return finalize({ title, tracks: [{ name: 'Melody' }], notes, measures, beats });
}

