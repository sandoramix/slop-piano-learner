'use strict';
// ====================================================================
// MIDI
// ====================================================================
function parseMIDI(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const tag = p => String.fromCharCode(u8[p], u8[p + 1], u8[p + 2], u8[p + 3]);
  if (tag(0) !== 'MThd') throw new Error('Not a MIDI file');
  const ntr = dv.getUint16(10), div = dv.getUint16(12);
  if (div & 0x8000) throw new Error('SMPTE-timed MIDI unsupported');
  let p = 14; const tempos = [], sigs = [], raw = [];
  for (let ti = 0; ti < ntr; ti++) {
    if (tag(p) !== 'MTrk') break;
    const len = dv.getUint32(p + 4); let q = p + 8; const end = Math.min(q + len, u8.length); p = q + len;
    let tick = 0, status = 0, name = '';
    const on = {}, nts = [];
    const vlq = () => { let v = 0, b; do { b = u8[q++]; v = (v * 128) + (b & 0x7f); } while ((b & 0x80) && q < end); return v; };
    while (q < end) {
      tick += vlq();
      if (u8[q] & 0x80) { status = u8[q]; q++; }
      if (status === 0xFF) {
        const type = u8[q++], l = vlq();
        if (type === 0x51 && l === 3) tempos.push({ tick, mpqn: (u8[q] << 16) | (u8[q + 1] << 8) | u8[q + 2] });
        else if (type === 0x58 && l >= 2) sigs.push({ tick, num: u8[q], den: 1 << u8[q + 1] });
        else if (type === 0x03) name = new TextDecoder().decode(u8.subarray(q, q + l));
        q += l;
      } else if (status === 0xF0 || status === 0xF7) { q += vlq(); }
      else {
        const hi = status & 0xF0, ch = status & 0x0F;
        const a = u8[q++]; const c = (hi === 0xC0 || hi === 0xD0) ? 0 : u8[q++];
        const key = ch + ':' + a;
        if (hi === 0x90 && c > 0) (on[key] = on[key] || []).push(tick);
        else if (hi === 0x80 || (hi === 0x90 && c === 0)) {
          const st = on[key];
          if (st && st.length) { const t0 = st.shift(); nts.push({ tick: t0, dur: tick - t0, midi: a, ch }); }
        }
      }
    }
    raw.push({ name, notes: nts });
  }
  tempos.sort((a, b) => a.tick - b.tick);
  const segs = [{ tick: 0, sec: 0, mpqn: 500000 }];
  tempos.forEach(t => {
    const l = segs[segs.length - 1];
    if (t.tick <= l.tick) l.mpqn = t.mpqn;
    else segs.push({ tick: t.tick, sec: l.sec + (t.tick - l.tick) * l.mpqn / 1e6 / div, mpqn: t.mpqn });
  });
  const secAt = tk => { let i = lb(segs, tk + 1, s => s.tick) - 1; if (i < 0) i = 0; const s = segs[i]; return s.sec + (tk - s.tick) * s.mpqn / 1e6 / div; };
  const tracks = [], notes = []; let endTick = 0;
  raw.forEach((rt, ri) => {
    const chans = [...new Set(rt.notes.filter(n => n.ch !== 9).map(n => n.ch))];
    chans.forEach(ch => {
      const idx = tracks.length;
      tracks.push({ name: (rt.name || 'Track ' + (ri + 1)) + (chans.length > 1 ? ' (ch ' + (ch + 1) + ')' : '') });
      rt.notes.filter(n => n.ch === ch).forEach(n => {
        const t = secAt(n.tick);
        notes.push({ midi: n.midi, t, d: Math.max(0.06, secAt(n.tick + n.dur) - t), tr: idx });
        endTick = Math.max(endTick, n.tick + n.dur);
      });
    });
  });
  sigs.sort((a, b) => a.tick - b.tick);
  const measures = [], beats = [];
  let tick = 0, guard = 0;
  while ((tick < endTick || !measures.length) && guard++ < 5000) {
    let sg = { num: 4, den: 4 };
    for (const s of sigs) if (s.tick <= tick) sg = s;
    const mt = sg.num * 4 / sg.den * div;
    const bq = ((sg.den === 8 && sg.num % 3 === 0 && sg.num > 3) ? 1.5 : 4 / sg.den) * div;
    measures.push({ t0: secAt(tick), t1: secAt(tick + mt) });
    for (let j = 0; j * bq < mt - 1e-6; j++) beats.push({ t: secAt(tick + j * bq), strong: j === 0 });
    tick += mt;
  }
  return finalize({ title: '', tracks, notes, measures, beats });
}

