# Piano Practice

A browser app for practising piano songs. Falling notes show *what* and *when*, the keyboard and a
two-hand diagram show *which finger*, and the microphone listens so the song waits for you.
No build step, no dependencies: plain HTML, CSS and JavaScript.

> [!WARNING]
> **AI-generated project.** As the `slop-` prefix says, the design, documentation and code in this repository were produced mostly by an AI coding agent. The project is provided as-is and will probably not be maintained. Issues and pull requests may go unanswered. Review the code before you rely on it.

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
- Mic listening with chord detection (pick which microphone in Settings, or choose **Computer audio** to listen to whatever the PC plays, e.g. a Bluetooth piano, via a tab/screen share with audio; Chrome/Edge on desktop), a **MIDI keyboard** (USB or Bluetooth MIDI via Web MIDI; Chrome/Edge on desktop or Android, not iOS), or click the on-screen keys.
- Step through by hand: previous / next note and bar buttons (← →, with Shift for bars).
- Keyboard height Full / Small / Mini, to give the notes more room.
- Hand and finger suggestions (from the file's fingering marks when present, otherwise computed:
  hand split per chord, reach limits, held notes, thumb-under/over).
- Practice one hand (other hand dim / hidden / played for you), loop any bar range, change speed,
  shift octaves, metronome.
- Sounds: sampled grand piano (Salamander, fetched from `tonejs.github.io` on first use), electric
  piano, organ, music box, synth.
- Record what you play and export it as a MIDI file.
- **Sheet view**: grand-staff notation drawn from the score (key signature, accidentals, chords, note lengths, bar numbers), shown alone or together with the falling notes. The whole piece is there as lines you can scroll at any time; it follows along until you scroll yourself ("Current bar" goes back). Tap a bar to jump there. Rests, beams and ties are not drawn.
- **Made for phones**: the keyboard fits the screen and never moves (optional zoomed modes in Settings), Calm mode removes pulsing and gliding, a Fullscreen button (Android) locks landscape, the screen stays awake while you practise, and the layout fills the screen when held sideways (upright works too, with a suggestion to rotate), and buttons shrink to icons. Free mode + Sheet view has nothing moving at all except page turns.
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

## Android app (hears what other apps play)

A browser can't capture the phone's own audio, so there's a small Tauri 2 wrapper. It records other
apps' sound (Android 10+, `AudioPlaybackCapture`) and feeds it to the same note detection as the mic.
Use it when the piano's sound reaches the phone through another app (Bluetooth audio, a synth app)
and you want no room noise.

Release: `git tag v1.2.3 && git push origin v1.2.3`. The **Android APK** workflow
(`.github/workflows/android.yml`) creates a draft release, builds and signs the APK with the version
from the tag, attaches `piano-practice.apk`, then publishes the release. If the build fails, the
draft stays; delete it (or fix and re-run the workflow) before reusing the tag. Running the workflow
by hand makes a test build: the APK is a run artifact and no release is touched.

Updates: on start the app asks GitHub for the latest published release (`js/updater.js`). If its tag
is newer than the installed version it shows an "Update" bar, downloads the APK and opens Android's
install screen. The APK is kept (and a broken download resumes), so switching away doesn't start over. The first time, Android asks you to allow "Install unknown apps" for the app. This
needs the repo's releases to be readable without a login (public repo) and the same signing key on
every release. Install the first APK by hand from the release page.

In the app: Settings → Microphone → Input → **Phone audio**, then Start mic. Allow the microphone
and the screen-capture prompt; pick **Entire screen** if asked. Capture is audio only, and a
notification shows while it runs. Apps can opt out of being captured, and some (calls, DRM video)
always do.

Updating in place needs the same signing key every build. Make a keystore once and store it as repo
secrets (Settings → Secrets and variables → Actions):

```
keytool -genkeypair -keystore release.keystore -alias pianopractice -keyalg RSA -keysize 2048 -validity 10000
# PowerShell: [Convert]::ToBase64String([IO.File]::ReadAllBytes("release.keystore"))
```

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_B64` | the base64 text of `release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_KEY_ALIAS` | the alias (`pianopractice` above) |
| `ANDROID_KEY_PASSWORD` | the key password (optional; defaults to the keystore password) |

Keep a copy of the keystore somewhere safe: lose it and you must uninstall the app to switch keys.
Without the secrets each build gets a random key, so uninstall the old app before installing a new one.

`icon/` holds the launcher icon layers. `src-tauri/` is the Rust shell, `android-overlay/` the Kotlin that `scripts/patch-android.mjs` copies
into the generated project, `scripts/stage-web.mjs` copies the site into `app-dist/`.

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

The files in `songs/` are third-party arrangements of copyrighted songs, included as examples.
Don't assume you may redistribute them.
