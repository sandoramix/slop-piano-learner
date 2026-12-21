'use strict';
// ====================================================================
// wiring
// ====================================================================
$('importBtn').onclick = () => $('file').click();
$('file').onchange = e => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; };
let dragDepth = 0;
addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; $('drop').style.display = 'flex'; });
addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('drop').style.display = 'none'; } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; $('drop').style.display = 'none'; if (e.dataTransfer.files[0]) importFile(e.dataTransfer.files[0]); });

$('songSel').onchange = e => selectSong(e.target.value);
$('delSong').onclick = () => {
  const v = $('songSel').value; if (!v.startsWith('l:')) return;
  const lib = libLoad(); delete lib[v.slice(2)]; libSave(lib);
  fillSongs('b:C major scale'); selectSong('b:C major scale');
};
$('micBtn').onclick = () => stream ? stopMic() : startMic();
$('retryBtn').onclick = () => startMic();
$('micSel').onchange = e => pickMic(e.target.value);
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', listMics);
listMics();
$('playBtn').onclick = () => {
  if (mode === 'free') { resetRange(); return; }
  if (!running && pos >= endT - 1e-3) resetRange();
  else if (!running && seeked && mode !== 'wait') { pos -= 1; beatPtr = lb(score.beats, pos, byT); }
  seeked = false;
  if (!running) followSheet();
  setRunning(!running);
};
$('stopBtn').onclick = () => { setRunning(false); resetRange(); seeked = false; followSheet(); };
$('prevBar').onclick = () => stepBar(-1);
$('nextBar').onclick = () => stepBar(1);
$('prevStep').onclick = () => seek(ptr - 1);
$('nextStep').onclick = () => seek(ptr + 1);
document.querySelectorAll('input[name=mode]').forEach(r => r.onchange = () => {
  mode = document.querySelector('input[name=mode]:checked').value; setRunning(false); resetRange();
});
$('speed').oninput = e => { speed = e.target.value / 100; $('speedV').textContent = e.target.value + '%'; };
$('sens').oninput = showGate; showGate();
$('lat').oninput =e => { $('latV').textContent = e.target.value + 'ms'; };
const applyRange = () => setRange((+$('rA').value || 1) - 1, (+$('rB').value || 1) - 1);
$('rA').onchange = applyRange; $('rB').onchange = applyRange;
$('whole').onclick = () => setRange(0, score.measures.length - 1);
$('partSel').onchange = e => {
  if (e.target.value === 'all') return setRange(0, score.measures.length - 1);
  setRange(...e.target.value.split(':').map(Number));
};
$('staffOrder').checked = staffOrder = prefs.staff !== false;
$('staffOrder').onchange = e => { prefs.staff = staffOrder = e.target.checked; savePrefs(); reguessHands(); };
$('clefSel').value = bottomClef = prefs.clef || 'auto';
$('clefSel').onchange = e => { prefs.clef = bottomClef = e.target.value; savePrefs(); if (score) score._sheet = null; };
$('labels').onchange = e => $('kb').classList.toggle('noLabels', !e.target.checked);
$('hearNext').onclick = () => {
  if (ptr >= endPtr || !steps[ptr]) return;
  muteUntil = performance.now() + 1200;
  steps[ptr].notes.forEach(n => tone(n.midi, 0.9));
};
$('addSong').onclick = () => {
  try {
    const sc = simpleScore($('customName').value.trim() || 'My melody', $('custom').value);
    const lib = libLoad(); lib[sc.title] = pack(sc); libSave(lib);
    fillSongs('l:' + sc.title); loadScore(sc);
  } catch (e) { alert(e.message); }
};
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;                        // typing in a settings dialog must not toggle play
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'radio') return;
  if (e.code === 'Space' && mode !== 'free') { e.preventDefault(); $('playBtn').click(); }
  const dir = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0;
  if (dir && !/INPUT|SELECT/.test(document.activeElement.tagName) && !$('songPick').contains(document.activeElement)) {
    e.preventDefault(); if (e.shiftKey) stepBar(dir); else seek(ptr + dir);
  }
});
addEventListener('resize', resizeCanvases);

// ---- modals: Settings (tabs) and, on small screens, the practice options sheet ----
function showSettingsTab(name) {
  const dlg = $('settingsDlg');
  dlg.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  dlg.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== name; });
  $('opts').scrollTop = 0;
}
function openSettings(tab) {
  const dlg = $('settingsDlg');
  if (tab) showSettingsTab(tab);
  if (!dlg.open) dlg.showModal();
}
function initDialogs() {
  document.querySelectorAll('dialog').forEach(d => {
    d.querySelector('.dlgClose').onclick = () => d.close();
    d.addEventListener('click', e => { if (e.target === d) d.close(); });     // click on the dimmed backdrop
  });
  $('settingsBtn').onclick = () => openSettings();
  $('settingsDlg').querySelectorAll('.tabs button').forEach(b => { b.onclick = () => showSettingsTab(b.dataset.tab); });
  const more = $('moreDlg'), ctl = $('moreCtl');
  $('moreBtn').onclick = () => {
    $('moreDlgBody').appendChild(ctl); ctl.classList.add('open');
    more.showModal();
  };
  more.addEventListener('close', () => {
    ctl.classList.remove('open'); $('transPanel').appendChild(ctl);
  });
}

buildHands();
initDialogs();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
initPicker();
initMobile();
initMidiUI();
(async function init() {
  await loadSongIndex();                          // bundled MIDI list from songs/index.json
  fillSongs('b:C major scale');
  selectSong('b:C major scale');
  setInterval(analyse, 40);                       // mic analysis tick (started only once every script is loaded)
  requestAnimationFrame(frame);
})();
