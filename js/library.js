'use strict';
// ====================================================================
// loading scores / library
// ====================================================================
const BUILTIN = {
  'C major scale': 'C4 D4 E4 F4 G4 A4 B4 C5 B4 A4 G4 F4 E4 D4 C4',
  'Twinkle Twinkle': 'C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4 G4 G4 F4 F4 E4 E4 D4 G4 G4 F4 F4 E4 E4 D4 C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4',
  'Ode to Joy': 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4',
  'Mary Had a Little Lamb': 'E4 D4 C4 D4 E4 E4 E4 D4 D4 D4 E4 G4 G4 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4',
  'Happy Birthday': 'C4 C4 D4 C4 F4 E4 C4 C4 D4 C4 G4 F4 C4 C4 C5 A4 F4 E4 D4 Bb4 Bb4 A4 F4 G4 F4',
};
// Bundled MIDI files live in songs/ and are listed in songs/index.json: [{ "title", "file", "credit"?, "bars"?: [from, to] }]
let MIDI_LIST = [];
async function loadSongIndex() {
  try {
    const r = await fetch('songs/index.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    MIDI_LIST = await r.json();
  } catch (e) {
    MIDI_LIST = [];
    setStatus('Bundled MIDI songs unavailable: open the app through a web server, not file://', true);
  }
}
const LIB_KEY = 'pp_lib_v1';
const libLoad = () => { try { return JSON.parse(localStorage.getItem(LIB_KEY) || '{}'); } catch (e) { return {}; } };
function libSave(o) { try { localStorage.setItem(LIB_KEY, JSON.stringify(o)); return true; } catch (e) { alert('Could not save to library (storage full?). Song still loaded.'); return false; } }
function pack(sc) {
  const r = x => +x.toFixed(3);
  return { title: sc.title, tracks: sc.tracks.map(t => t.name),
    hands: sc.tracks.map(t => (t.auto ? null : t.hand)),   // guesses are made again on load
    notes: sc.notes.map(n => [n.m0, r(n.t), r(n.d), n.tr, n.fing || 0]),
    measures: sc.measures.map(m => [r(m.t0), r(m.t1)]), beats: sc.beats.map(b => [r(b.t), b.strong ? 1 : 0]) };
}
function unpack(p) {
  return finalize({ title: p.title, tracks: p.tracks.map((name, i) => ({ name, hand: (p.hands || [])[i] })),
    notes: p.notes.map(a => ({ midi: a[0], t: a[1], d: a[2], tr: a[3], fing: a[4] || 0 })),
    measures: p.measures.map(a => ({ t0: a[0], t1: a[1] })), beats: p.beats.map(a => ({ t: a[0], strong: !!a[1] })) });
}
function fillSongs(sel) {
  const s = $('songSel'); s.innerHTML = '';
  const lib = libLoad();
  const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); };
  Object.keys(lib).forEach(k => add('l:' + k, '★ ' + k));
  MIDI_LIST.forEach(s => add('m:' + s.title, '🎵 ' + s.title));
  Object.keys(BUILTIN).forEach(k => add('b:' + k, k));
  if (sel) s.value = sel;
  $('delSong').hidden = !s.value.startsWith('l:');
  renderPicker();
}
function loadScore(sc) {
  setRunning(false); loops = 0; octShift = 0; $('octV').textContent = '0';
  score = sc; $('title').textContent = sc.title;
  buildKeyboard(); sizeAnalyser(); fingerAll(sc); buildSteps(); handSig = ''; preloadSamples();
  renderTracks(); resizeCanvases();
  fillParts(); setRange(0, sc.measures.length - 1);
  $('kb').classList.toggle('noLabels', !$('labels').checked);
}
function renderTracks() {
  const box = $('tracks'); box.innerHTML = '';
  score.tracks.forEach(t => {
    const d = document.createElement('div'); d.className = 'trk';
    d.innerHTML = `<span class="sw" style="background:${t.color}"></span><span>${t.name.replace(/</g, '&lt;')}</span>
      <select class="ms"><option value="play">Play</option><option value="show">Show only</option><option value="hide">Hide</option></select>
      <select class="hs" title="Which hand plays this track (fingering follows)"><option value="R">Right hand</option><option value="L">Left hand</option><option value="split">Both hands (auto-split)</option></select>`;
    const sel = d.querySelector('.ms'); sel.value = t.mode;
    sel.onchange = () => { t.mode = sel.value; buildSteps(); resetRange(); drawOverviewBase(); };
    const hsel = d.querySelector('.hs'); hsel.value = t.hand;
    hsel.onchange = () => { t.hand = hsel.value; t.auto = false; fingerAll(score); buildSteps(); resetRange(); handSig = ''; };
    box.appendChild(d);
  });
}
// the staff-order setting changed: redo every guessed hand, keeping those from the file or picked by the user
function reguessHands() {
  score.tracks.forEach(t => { if (t.auto) delete t.hand; });
  resolveHands(score); fingerAll(score); buildSteps(); resetRange(); handSig = ''; renderTracks();
}
async function importFile(file) {
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    let sc;
    if (String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) === 'MThd') sc = parseMIDI(buf);
    else if (buf[0] === 0x50 && buf[1] === 0x4B) sc = parseMusicXML(await readMXL(buf));
    else sc = parseMusicXML(new TextDecoder('utf-8').decode(buf));
    if (!sc.notes.length) throw new Error('No notes found in file');
    if (!sc.title) sc.title = file.name.replace(/\.[^.]+$/, '');
    const lib = libLoad(); lib[sc.title] = pack(sc); libSave(lib);
    fillSongs('l:' + sc.title); loadScore(sc);
    setStatus(`Imported "${sc.title}": ${sc.notes.length} notes, ${sc.measures.length} bars, ${sc.tracks.length} track(s)`);
  } catch (e) { console.error(e); setStatus('Import failed: ' + e.message, true); }
}
async function selectSong(v) {
  try {
    if (v.startsWith('m:')) {
      const entry = MIDI_LIST.find(s => s.title === v.slice(2));
      if (!entry) throw new Error('song not found');
      const r = await fetch('songs/' + entry.file, { cache: 'no-cache' });
      if (!r.ok) throw new Error('could not load ' + entry.file + ' (HTTP ' + r.status + ')');
      let sc = parseMIDI(new Uint8Array(await r.arrayBuffer()));
      if (entry.bars) sc = sliceBars(sc, ...entry.bars);
      sc.title = entry.title; loadScore(sc);
    } else if (v.startsWith('b:')) loadScore(simpleScore(v.slice(2), BUILTIN[v.slice(2)]));
    else { const lib = libLoad(); loadScore(unpack(lib[v.slice(2)])); }
  } catch (e) { setStatus('Load failed: ' + e.message, true); }
  $('delSong').hidden = !v.startsWith('l:');
}

