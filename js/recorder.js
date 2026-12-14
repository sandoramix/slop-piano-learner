'use strict';
// ====================================================================
// recording what you play -> MIDI file
// ====================================================================
const rec = { on: false, t0: 0, open: new Map(), notes: [] };
function recTick(act, now) {
  if (!rec.on) return;
  const tNow = Math.max(0, (now - rec.t0) / 1000 - latSec());   // compensate mic delay
  for (const m of act) {
    const o = rec.open.get(m);
    if (o) { o.last = tNow; o.miss = 0; } else rec.open.set(m, { t: tNow, last: tNow, miss: 0 });
  }
  for (const [m, o] of [...rec.open]) {
    if (act.has(m)) continue;
    if (++o.miss >= 3) { rec.open.delete(m); recPush(m, o); }       // gone for ~120ms = note ended
  }
  $('recInfo').textContent = `● recording ${Math.round((now - rec.t0) / 1000)}s · ${rec.notes.length} notes`;
}
function recPush(m, o) {
  const d = o.last - o.t + 0.04;
  if (d >= 0.06) rec.notes.push({ midi: m, t: o.t, d });
}
function stopRec() {
  for (const [m, o] of rec.open) recPush(m, o);
  rec.open.clear(); rec.on = false;
  $('recBtn').textContent = '⏺ Record my playing'; $('recBtn').classList.remove('on');
  $('expBtn').disabled = !rec.notes.length;
  $('recInfo').textContent = rec.notes.length ? `${rec.notes.length} notes recorded` : 'nothing recorded';
}
function writeMIDI(notes) {
  const tps = 960;                                   // 480 ticks/quarter at 120 bpm
  const ev = [];
  notes.forEach(n => {
    ev.push({ tk: Math.round(n.t * tps), on: 1, m: n.midi });
    ev.push({ tk: Math.round((n.t + n.d) * tps), on: 0, m: n.midi });
  });
  ev.sort((a, b) => a.tk - b.tk || a.on - b.on);
  const vlq = v => { const b = [v & 0x7f]; v >>= 7; while (v > 0) { b.unshift((v & 0x7f) | 0x80); v >>= 7; } return b; };
  const body = [0x00, 0xFF, 0x51, 0x03, 0x07, 0xA1, 0x20, 0x00, 0xFF, 0x58, 0x04, 4, 2, 24, 8];
  let last = 0;
  ev.forEach(e => { body.push(...vlq(e.tk - last), e.on ? 0x90 : 0x80, e.m, e.on ? 80 : 0); last = e.tk; });
  body.push(0x00, 0xFF, 0x2F, 0x00);
  const len = body.length;
  return new Uint8Array([0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xE0,
    0x4D, 0x54, 0x72, 0x6B, (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255, ...body]);
}
$('recBtn').onclick = () => {
  if (rec.on) { stopRec(); return; }
  if (!stream && !(typeof midiConnected === 'function' && midiConnected())) setStatus('Mic is off: only clicked keys will be recorded', true);
  rec.notes = []; rec.open = new Map(); rec.t0 = performance.now(); rec.on = true;
  $('expBtn').disabled = true;
  $('recBtn').textContent = '⏹ Stop recording'; $('recBtn').classList.add('on');
};
$('expBtn').onclick = () => {
  if (!rec.notes.length) return;
  const notes = rec.notes.slice().sort((a, b) => a.t - b.t || a.midi - b.midi);
  const blob = new Blob([writeMIDI(notes)], { type: 'audio/midi' });
  const a = document.createElement('a');
  const d = new Date(), p = x => String(x).padStart(2, '0');
  a.href = URL.createObjectURL(blob);
  a.download = `recording-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.mid`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

