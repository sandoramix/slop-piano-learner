'use strict';
// ====================================================================
// song picker: searchable, grouped list on top of the hidden #songSel (which stays the source of truth)
// ====================================================================
const pickerState = { open: false, items: [], shown: [], active: -1 };

function pickerItems() {
  const lib = libLoad(), items = [];
  Object.keys(lib).forEach(k => items.push({ v: 'l:' + k, group: 'Saved (this browser)', title: k, icon: '★',
    sub: (lib[k].notes ? lib[k].notes.length + ' notes' : '') }));
  MIDI_LIST.forEach(s => items.push({ v: 'm:' + s.title, group: 'Bundled songs', title: s.title, icon: '🎵',
    sub: [s.credit, s.len, s.notes ? s.notes + ' notes' : ''].filter(Boolean).join(' · ') }));
  Object.keys(BUILTIN).forEach(k => items.push({ v: 'b:' + k, group: 'Practice melodies', title: k, icon: '♪',
    sub: BUILTIN[k].trim().split(/\s+/).length + ' notes' }));
  return items;
}
function renderPicker() {
  pickerState.items = pickerItems();
  const cur = $('songSel').value, it = pickerState.items.find(i => i.v === cur);
  $('songBtnText').textContent = it ? it.icon + ' ' + it.title : 'Choose a song…';
  if (pickerState.open) drawPickerList();
}
function drawPickerList() {
  const q = $('songSearch').value.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  const hay = i => (i.title + ' ' + i.sub).toLowerCase();
  pickerState.shown = pickerState.items.filter(i => words.every(w => hay(i).includes(w)));
  const list = $('songList'); list.innerHTML = '';
  if (!pickerState.shown.length) {
    const e = document.createElement('div'); e.className = 'pkEmpty'; e.textContent = 'No match'; list.appendChild(e);
    pickerState.active = -1; return;
  }
  const cur = $('songSel').value;
  if (pickerState.active < 0 || pickerState.active >= pickerState.shown.length) {
    const ci = pickerState.shown.findIndex(i => i.v === cur); pickerState.active = ci >= 0 ? ci : 0;
  }
  let lastGroup = '';
  pickerState.shown.forEach((it, idx) => {
    if (it.group !== lastGroup) {
      lastGroup = it.group; const h = document.createElement('div'); h.className = 'pkGroup'; h.textContent = it.group; list.appendChild(h);
    }
    const row = document.createElement('div');
    row.className = 'pkItem' + (it.v === cur ? ' cur' : '') + (idx === pickerState.active ? ' act' : '');
    row.dataset.idx = idx;
    const t = document.createElement('div'); t.className = 'pkTitle'; t.textContent = it.icon + ' ' + it.title;
    row.appendChild(t);
    if (it.sub) { const s = document.createElement('div'); s.className = 'pkSub'; s.textContent = it.sub; row.appendChild(s); }
    list.appendChild(row);
  });
  const a = list.querySelector('.act'); if (a) a.scrollIntoView({ block: 'nearest' });
}
function openPicker() {
  pickerState.open = true; pickerState.active = -1;
  $('songPanel').hidden = false; $('songBtn').setAttribute('aria-expanded', 'true');
  $('songSearch').value = ''; drawPickerList();
  if (!matchMedia('(pointer: coarse)').matches) $('songSearch').focus();   // don't pop the phone keyboard
}
function closePicker() {
  pickerState.open = false; $('songPanel').hidden = true; $('songBtn').setAttribute('aria-expanded', 'false');
}
function pickSong(v) {
  closePicker();
  const s = $('songSel'); if (s.value === v) return;
  s.value = v; s.dispatchEvent(new Event('change'));
  renderPicker();
}
function moveActive(d) {
  const n = pickerState.shown.length; if (!n) return;
  pickerState.active = (pickerState.active + d + n) % n; drawPickerList();
}
function initPicker() {
  $('songBtn').onclick = () => (pickerState.open ? closePicker() : openPicker());
  $('songSearch').oninput = () => { pickerState.active = -1; drawPickerList(); };
  $('songList').onclick = e => {
    const row = e.target.closest('.pkItem'); if (row) pickSong(pickerState.shown[+row.dataset.idx].v);
  };
  $('songList').onmousemove = e => {
    const row = e.target.closest('.pkItem');
    if (row && +row.dataset.idx !== pickerState.active) {
      pickerState.active = +row.dataset.idx;
      $('songList').querySelectorAll('.act').forEach(x => x.classList.remove('act')); row.classList.add('act');
    }
  };
  $('songPanel').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveActive(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveActive(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); const it = pickerState.shown[pickerState.active]; if (it) pickSong(it.v); }
    else if (e.key === 'Escape') { e.preventDefault(); closePicker(); $('songBtn').focus(); }
  });
  document.addEventListener('pointerdown', e => { if (pickerState.open && !$('songPick').contains(e.target)) closePicker(); });
  $('songBtn').addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); openPicker(); } });
}
