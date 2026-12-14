# Piano Practice

A browser app for practising piano songs. Falling notes show *what* and *when*, the keyboard and a
two-hand diagram show *which finger*, and the microphone listens so the song waits for you.
No build step, no dependencies: plain HTML, CSS and JavaScript.

## Run it

Serve the folder over HTTP (opening `index.html` straight from disk won't load the bundled songs):

```
python -m http.server 8000
```

Open <http://localhost:8000>. The microphone only works on `localhost` or an **https** page, so when
hosting it for other devices (e.g. your phone) put it behind TLS.

## Features

- Import MusicXML (`.musicxml`, `.xml`, `.mxl`) or MIDI (`.mid`) files, e.g. exported from MuseScore.
  Imports are kept in the browser's local storage.
- Modes: **Wait for me** (time stops until you play the lit keys), **Free** (no rhythm, next notes
  lined up), **Play along** (timing feedback), **Watch** (the app plays it).
- Mic listening with chord detection (pick which microphone in Settings), a **MIDI keyboard** (USB or Bluetooth MIDI via Web MIDI; Chrome/Edge on desktop or Android, not iOS), or click the on-screen keys.
- Hand and finger suggestions (from the file's fingering marks when present, otherwise computed:
  hand split per chord, reach limits, held notes, thumb-under/over).
- Practice one hand (other hand dim / hidden / played for you), loop any bar range, change speed,
  shift octaves, metronome.
- Sounds: sampled grand piano (Salamander, fetched from `tonejs.github.io` on first use), electric
  piano, organ, music box, synth.
- Record what you play and export it as a MIDI file.
- **Sheet view**: grand-staff notation drawn from the score (key signature, accidentals, chords, note lengths, bar numbers), shown alone or together with the falling notes. It turns pages instead of scrolling; tap a bar (while stopped) to start from there. Rests, beams and ties are not drawn.
- **Made for phones**: the keyboard fits the screen and never moves (optional zoomed modes in Settings), Calm mode removes pulsing and gliding, a Fullscreen button (Android) locks landscape, the screen stays awake while you practise, and the layout fills the screen when held sideways. Free mode + Sheet view has nothing moving at all except page turns.
- Installable on phones (web app manifest, opens fullscreen when installed; service worker for offline use).

## Layout

```
index.html            page markup; loads the scripts below in this order
css/style.css         styles (including the phone layout)
js/util.js            constants and small helpers
js/score.js           score model, hand guessing, simple melodies
js/musicxml.js        MusicXML + MXL (zip) parser
js/midi.js            MIDI parser
js/state.js           shared state, per-note "role" (play / dim / hide / backing)
js/fingering.js       hand assignment + fingering search, hand diagram
js/audio.js           sounds (sampled piano + synths), metronome click
js/keyboard.js        on-screen keyboard, key highlighting, auto-scroll
js/transport.js       steps, bar range, play/pause, matching, main frame loop
js/draw.js            falling-notes lane, free-mode lane, overview strip
js/mic.js             microphone analysis (spectrum peaks), mic selection
js/midiin.js          live MIDI keyboard input (Web MIDI)
js/recorder.js        record playing, write MIDI
js/controls.js        hand pick, octave shift, sound selector wiring
js/library.js         saved/bundled songs, importing files
js/picker.js          searchable song picker
js/main.js            event wiring and start-up
songs/                bundled MIDI files + index.json
manifest.webmanifest, sw.js, icon.svg    installable-app files
```

The scripts are classic (non-module) scripts that share one global scope, so file order in
`index.html` matters.

## Adding bundled songs

Drop a `.mid` file into `songs/` and add an entry to `songs/index.json`:

```json
{ "title": "My Song", "file": "my-song.mid", "credit": "Arranged by Someone", "len": "2:30", "notes": 900 }
```

`credit`, `len` and `notes` are optional and only shown in the picker.

To list one part of a file (a movement, a section) as its own song, add `"bars": [from, to]`
(1-based, inclusive). Several entries can share one file; give each a different `title`.

After changing any script or the stylesheet, raise the version number in two places: `V` in `sw.js`
and the `?v=` on the URLs in `index.html`. Otherwise a browser can mix a new page with old cached
files and show a broken layout. If you add a script, also add it to the `CORE` list in `sw.js`.

## Keeping it out of search engines

The app is marked non-indexable in three ways:

- `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex">` in `index.html`
- `robots.txt` disallowing everything (search engines and the common AI crawlers)
- recommended: an `X-Robots-Tag` response header from your web server, which also covers the
  `.mid`, `.json` and `.js` files that a meta tag can't reach:

  nginx:
  ```
  add_header X-Robots-Tag "noindex, nofollow, noarchive, nosnippet" always;
  ```
  Apache:
  ```
  Header set X-Robots-Tag "noindex, nofollow, noarchive, nosnippet"
  ```

These are requests that well-behaved crawlers honour; they don't stop anyone who has the URL. If the
site must be genuinely private, add HTTP basic auth (or similar) at the web server as well.

## About the bundled MIDI files

The files in `songs/` are third-party arrangements of copyrighted songs, included here for personal
practice. If you publish this repository, check you have the right to redistribute them or remove
them from `songs/` and `songs/index.json` first.
