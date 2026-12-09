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
// guess which hand each track is for (user can override in the track list)
function resolveHands(sc) {
  sc.tracks.forEach((t, i) => {
    if (t.hand === 'R' || t.hand === 'L' || t.hand === 'split') return;
    const ps = sc.notes.filter(n => n.tr === i).map(n => n.midi).sort((a, b) => a - b);
    const q = f => ps[Math.min(ps.length - 1, Math.floor(ps.length * f))];
    if (/left|\bLH\b|bass|lower/i.test(t.name)) t.hand = 'L';
    else if (/right|\bRH\b|treble|upper/i.test(t.name)) t.hand = 'R';
    else if (q(0.1) < 57 && q(0.9) > 69) t.hand = 'split';
    else t.hand = q(0.5) < 60 ? 'L' : 'R';
  });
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

