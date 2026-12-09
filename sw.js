// Offline cache: network first (so updates show up), cache as fallback.
// Core files are cached at install; everything else (songs, piano samples) is cached after first use.
const CACHE = 'piano-practice-v4';
const CORE = [
  './', './index.html', './manifest.webmanifest', './icon.svg', './css/style.css',
  './js/util.js', './js/score.js', './js/musicxml.js', './js/midi.js', './js/state.js', './js/fingering.js',
  './js/audio.js', './js/keyboard.js', './js/transport.js', './js/draw.js', './js/sheet.js', './js/mobile.js', './js/mic.js', './js/recorder.js',
  './js/controls.js', './js/library.js', './js/picker.js', './js/main.js', './songs/index.json',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && (res.type === 'basic' || res.type === 'cors')) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req))
  );
});
