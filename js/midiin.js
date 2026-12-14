'use strict';
// ====================================================================
// live MIDI keyboard input (Web MIDI: USB, and Bluetooth LE MIDI where the browser exposes it)
// Held keys are merged into the same "heard notes" set the microphone fills, so matching,
// highlighting and recording work unchanged.
// ====================================================================
let midiAccess = null;
const midiHeld = new Map();                 // note -> { down: bool, until: ms }  (until = minimum visible time, so very short taps still register)
const MIDI_MIN_HOLD = 150;

const midiInputs = () => midiAccess ? [...midiAccess.inputs.values()].filter(i => i.state !== 'disconnected') : [];
const midiWanted = inp => { const w = prefs.midiIn || 'all'; return w === 'all' || w === inp.id; };
const midiConnected = () => midiInputs().some(midiWanted);

// notes currently held on the keyboard (called from the analysis tick)
function midiNotes(now) {
  const out = [];
  for (const [m, o] of midiHeld) {
    if (o.down || o.until > now) out.push(m); else midiHeld.delete(m);
  }
  return out;
}

function onMidiMessage(e) {
  const d = e.data; if (!d || d.length < 2) return;
  const cmd = d[0] & 0xF0, ch = d[0] & 0x0F;
  if (ch === 9) return;                                         // drum channel
  const now = performance.now();
  if (cmd === 0x90 && d[2] > 0) {
    const m = d[1]; if (m < 21 || m > 108) return;
    midiHeld.set(m, { down: true, until: now + MIDI_MIN_HOLD });
    injectOnset = true;                                         // new key press: lets a repeated note count again
    if ($('midiSound').checked) { muteUntil = now + 700; tone(m, 1.2); }   // keep the mic from hearing our own speaker
  } else if (cmd === 0x80 || cmd === 0x90) {
    const o = midiHeld.get(d[1]); if (o) o.down = false;
  } else if (cmd === 0xB0 && (d[1] === 123 || d[1] === 120)) {  // all notes off
    midiHeld.forEach(o => { o.down = false; });
  }
}

function refreshMidi() {
  if (!midiAccess) return;
  const ins = midiInputs();
  const sel = $('midiSel'), want = prefs.midiIn || 'all';
  sel.innerHTML = '';
  const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); };
  add('all', ins.length > 1 ? 'All keyboards' : ins.length ? 'Any keyboard' : 'No keyboard found');
  ins.forEach(i => add(i.id, i.name || 'MIDI input'));
  sel.value = ins.some(i => i.id === want) ? want : 'all';
  midiHeld.clear();
  midiAccess.inputs.forEach(inp => {
    if (inp.state === 'disconnected') { inp.onmidimessage = null; return; }
    if (midiWanted(inp)) { inp.onmidimessage = onMidiMessage; if (inp.connection === 'closed') inp.open().catch(() => {}); }
    else inp.onmidimessage = null;
  });
  const act = ins.filter(midiWanted);
  const b = $('midiBtn');
  b.classList.toggle('on', act.length > 0);
  b.textContent = act.length ? '🎹 ' + (act.length > 1 ? act.length + ' keyboards' : (act[0].name || 'Keyboard')) : '🎹 Connect keyboard';
  $('midiInfo').textContent = act.length ? '' : 'No MIDI keyboard found. Plug in / switch on, or pair it over Bluetooth, then press the button again.';
  setStatus(act.length ? 'MIDI: ' + act.map(i => i.name).join(', ') : 'No MIDI keyboard found', !act.length);
  if (act.length) keepAwake(true);
}

async function initMidi() {
  if (!navigator.requestMIDIAccess) {
    const msg = /iPhone|iPad|iPod/.test(navigator.userAgent)
      ? 'This browser has no Web MIDI. iPhone/iPad Safari and Chrome cannot do it; use a Web MIDI browser app, or the mic.'
      : 'This browser has no Web MIDI. Use Chrome / Edge (or Firefox) on desktop or Android.';
    $('midiInfo').textContent = msg; setStatus(msg, true); return;
  }
  try { midiAccess = await navigator.requestMIDIAccess({ sysex: false }); }
  catch (e) { setStatus('MIDI blocked: ' + e.message + ' (use localhost or https, and allow MIDI)', true); $('midiInfo').textContent = 'MIDI permission denied or unavailable (needs localhost or https).'; return; }
  midiAccess.onstatechange = refreshMidi;
  refreshMidi();
}

function initMidiUI() {
  $('midiSound').checked = !!prefs.midiSound;
  $('midiSound').onchange = e => { prefs.midiSound = e.target.checked; savePrefs(); if (e.target.checked) ctx(); };
  $('midiSel').onchange = e => { prefs.midiIn = e.target.value; savePrefs(); refreshMidi(); };
  $('midiBtn').onclick = () => { ctx(); if (midiAccess) refreshMidi(); else initMidi(); };   // click = user gesture: lets audio start
  // already allowed earlier: reconnect silently on load (audio unlocks on the first tap)
  if (navigator.requestMIDIAccess && navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'midi' }).then(p => {
      if (p.state === 'granted') { initMidi(); addEventListener('pointerdown', () => { if (prefs.midiSound) ctx(); }, { once: true }); }
    }).catch(() => {});
  }
}
