# Piano Practice

Learn and practise piano in the browser. Free, no account, no ads, nothing leaves your device.
Built by [sandoramix](https://github.com/sandoramix).
It listens to your piano (microphone or MIDI), waits for you, and shows both hands on the keyboard:
where they are, and how to get to the next place.

> [!WARNING]
> **AI-generated project.** As the `slop-` prefix says, the design, documentation and code in this repository were produced mostly by an AI coding agent. The project is provided as-is and will probably not be maintained. Issues and pull requests may go unanswered. Review the code before you rely on it.

## Run it

```
npm install
npm run dev
```

`npm run build` writes the finished site to `dist/`. Put that folder on any static web server. The
microphone and MIDI need `localhost` or an **https** address.

> [!IMPORTANT]
> The site has a build step now. A web server that used to serve this repository's root folder must
> serve `dist/` instead.

For GitHub Pages, set Settings → Pages → Source to **GitHub Actions**. `.github/workflows/pages.yml` does the rest.

## What is in it

- **Landing page** (`#/welcome`): what the app does, with a piano to try. Shown on the first visit; later it opens from the logo.
- **Today**: a short daily plan: warm-up, next lesson, a review that is due, something new to read, your song. Daily goal and streak.
- **Course**: 31 short lessons, from finding C to improvising over chords. Finished lessons come back for review after 1, 3, 7, 16, 35 and 90 days.
- **Songs**: hear any of them from the list or its page and jump anywhere in it. Ukrainian and Slavic music (Shchedryk, folk songs, Chopin, Tchaikovsky, Rachmaninoff), famous pieces from Bach to Joplin, plus your own MusicXML (`.musicxml`, `.xml`, `.mxl`) and MIDI (`.mid`).
  - Modes: *Wait for me*, *In time* (graded on notes and timing), *No rhythm*, *Listen*.
  - Falling notes, engraved sheet music with finger numbers, or both. Click any note to go there.
  - Hands on the keys with finger numbers, as a 2D drawing or shaded 3D. Before a change of position an outline shows where the hand goes, with an arrow and a label such as "Shift 4 keys right" or "Thumb under finger 3". The coloured band in the falling notes is the area the hand covers.
  - *Moves* lists the hand shifts of a piece, hardest first. Pick one to loop it slowly.
  - One hand at a time, any range of bars, loop with rising tempo, trouble bars marked, three arrangement levels, octave shift, metronome.
- **Exercises**: scales and arpeggios in every key with standard fingering, chords and inversions, progressions, sight reading that adapts its level, note reading, rhythm tapping, ear training, free play with chord names, scale lights and recording to MIDI.
- **Progress**: practice time, reading level, weak notes, results per song.
- Notes are called Do Re Mi, До Ре Мі or C D E: Settings → Display → Note names.
- Works offline once loaded, installs on phones, dark purple theme whose light answers every note you play (light theme too), backup to a file, reset of saved data.

Keys while practising: Space plays and pauses, ← → step through notes (with Shift through bars), ↓ plays the next
notes, Enter loops the bar, Backspace starts over, 1 2 3 choose left, both or right hand, 4 5 6 the view, - and +
the speed. **Ctrl+K** or / opens the quick menu: every action, song, lesson and exercise in one search box. The letters A to K
(and W E T Y U) play the piano; `,` and `.` change the octave.

## Layout

```
src/lib/            the engine: score model, parsers, fingering, hand positions, player, input, audio
src/lib/draw/       drawing: keyboard with modelled hands (three.js), falling notes, overview
src/lib/engrave.ts  sheet music (VexFlow)
src/lib/curriculum.ts   the lessons, as plain data
src/lib/generate.ts     scales, chords, progressions, sight-reading pieces, rhythms
src/ui/, src/pages/     Svelte components and pages
public/songs/       bundled MIDI files + index.json
tests/              npm test
```

Built with Svelte, Vite, VexFlow, @tonejs/midi, smplr (sampled sounds, downloaded on first use),
tonal and fflate.

## Adding bundled songs

Drop a `.mid` file into `public/songs/` and add an entry to `public/songs/index.json`:

```json
{ "title": "My Song", "file": "my-song.mid", "credit": "Arranged by Someone", "len": "2:30", "notes": 900 }
```

`credit`, `len` and `notes` are optional, and so are `level` (1-10), `set` (`slavic` or `famous`), `by`, `license` and `url`. To list one part of a file as its own song, add
`"bars": [from, to]` (1-based, inclusive) and give each entry a different `title`.

## Your own songs on the server

Songs that may not be published here can live in a folder of their own on the server. Put the `.mid` files and an
`index.json` (same format as above) in it and make it available as `songs-extra/` next to the site's `index.html`:

```yaml
volumes:
  - ./piano-songs-private:/usr/share/nginx/html/songs-extra:ro
```

Use the web root of your own server. The songs join the list; without the folder nothing changes. Anyone who can open
the site can download them, so keep such a site private. For local work, copy the folder to `public/songs-extra/`: git ignores it.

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

Updates: on start the app asks GitHub for the latest published release (`src/lib/updater.svelte.ts`). If its tag
is newer than the installed version it shows an "Update" bar, downloads the APK and opens Android's
install screen. The APK is kept (and a broken download resumes), so switching away doesn't start over. The first time, Android asks you to allow "Install unknown apps" for the app. This
needs the repo's releases to be readable without a login (public repo) and the same signing key on
every release. Install the first APK by hand from the release page.

In the app: Settings → Your piano → Microphone → Input → **Phone audio**, then Start listening. Allow the microphone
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
into the generated project, `npm run stage` builds the site into `app-dist/`.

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

Most pieces are public-domain compositions, typeset by volunteers of the Mutopia Project, Wikipedia and Wikimedia
Commons. Each keeps its own licence: see [public/songs/SOURCES.md](public/songs/SOURCES.md).
Songs under copyright do not belong in this repository: see *Your own songs on the server*.

## License

MIT for the code, see `LICENSE`. The bundled MIDI files are not covered. The hand models in `public/hands` come from [webxr-input-profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT, see `public/hands/LICENSE.txt`).
