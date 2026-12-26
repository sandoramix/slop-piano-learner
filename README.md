# Klaviatura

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

## Host it

It is a [SvelteKit](https://svelte.dev/docs/kit) app that runs on Node 22.17 or newer:

```
npm ci
npm run build
npm start
```

**Coolify**: add this repository as an application, choose **Dockerfile** as the build pack and `3000` as the port. The
`Dockerfile` does the three steps above with a Node version that is new enough; Nixpacks may pick an older one. For songs
of your own add a *Directory Mount* under Persistent Storage: source the folder on the server, destination `/app/songs-extra`.

| Variable | Meaning |
|---|---|
| `PORT`, `HOST` | where it listens, `3000` on every address by default |
| `SONGS_DIR` | folder with songs of your own, `songs-extra` by default (see below) |

Put it behind a web server with **https**: browsers allow the microphone and MIDI only there or on `localhost`.

> [!IMPORTANT]
> Earlier versions were plain files behind nginx or similar. Now the web server has to pass requests on to Node.
> Old addresses with a `#` still work.

## What is in it

- **Landing page** (`/welcome`): what the app does, with a piano to try. Shown on the first visit; later it opens from the logo.
- **Today**: a short daily plan: warm-up, next lesson, a review that is due, something new to read, your song. Daily goal and streak.
- **Course**: 31 short lessons, from finding C to improvising over chords. Finished lessons come back for review after 1, 3, 7, 16, 35 and 90 days.
- **Songs**: in sections made from the songs' categories (Course, Slavic, Famous, your own categories, Extra, Yours), with one search over all. Hear any of them from the list or its page and jump anywhere in it. Ukrainian and Slavic music (Shchedryk, folk songs, Chopin, Tchaikovsky, Rachmaninoff), famous pieces from Bach to Joplin, plus your own MusicXML (`.musicxml`, `.xml`, `.mxl`) and MIDI (`.mid`).
  - Modes: *Wait for me*, *In time* (graded on notes and timing), *No rhythm*, *Listen*.
  - Falling notes, engraved sheet music with finger numbers, or both. Click any note to go there.
  - Hands on the keys with finger numbers, as a 2D drawing or shaded 3D. Before a change of position an outline shows where the hand goes, with an arrow and a label such as "Shift 4 keys right" or "Thumb under finger 3". The coloured band in the falling notes is the area the hand covers.
  - *Moves* lists the hand shifts of a piece, hardest first. Pick one to loop it slowly.
  - One hand at a time, any range of bars, loop with rising tempo, trouble bars marked, three arrangement levels, octave shift, metronome.
- **Exercises**: scales and arpeggios in every key with standard fingering, chords and inversions, progressions, sight reading that adapts its level, note reading, rhythm tapping, ear training, free play with chord names, scale lights and recording to MIDI.
- **Progress**: practice time, reading level, weak notes, results per song.
- Notes are called Do Re Mi, До Ре Мі or C D E: Settings → Display → Note names.
- Works offline once loaded, installs on phones, calm dark theme (light one too), backup to a file, reset of saved data.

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
src/ui/             Svelte components
src/routes/         the pages, and the songs API (SvelteKit)
static/songs/       bundled MIDI files + index.json
tests/              npm test
```

Built with SvelteKit, VexFlow, @tonejs/midi, smplr (sampled sounds, downloaded on first use),
tonal and fflate.

## Adding bundled songs

Drop a `.mid` file into `static/songs/` and add an entry to `static/songs/index.json`:

```json
{ "title": "My Song", "file": "my-song.mid", "credit": "Arranged by Someone", "len": "2:30", "notes": 900 }
```

`credit`, `len` and `notes` are optional, and so are `level` (1-10), `category` (any name; each becomes a section, "Famous" if left out), `subcategory` (narrows a section that has two or more), `by`, `license` and `url`. To list one part of a file as its own song, add
`"bars": [from, to]` (1-based, inclusive) and give each entry a different `title`.

## Your own songs on the server

Songs that may not be published here can live in a folder of their own on the server. Put the `.mid` files and an
`index.json` (same format as above) in it, and point `SONGS_DIR` at it or mount it as `songs-extra/` in the folder
the server starts from:

```yaml
volumes:
  - ./piano-songs-private:/app/songs-extra:ro
```

Entries with a `category` show in that section, a new one if the name is new; the rest show under **Extra**. New songs appear without a restart; without the folder nothing changes. Anyone who can open the
site can download them, so keep such a site private. `songs-extra/` in this repository is ignored by git.

`/api/songs` lists every song and `/api/songs/<file>` downloads one.

## Android app (hears what other apps play)

A browser can't capture the phone's own audio, so there's a small Tauri 2 wrapper. It records other
apps' sound (Android 10+, `AudioPlaybackCapture`) and feeds it to the same note detection as the mic.
Use it when the piano's sound reaches the phone through another app (Bluetooth audio, a synth app)
and you want no room noise.



The free songs are inside the app. To get the others too, open Songs → Add and enter the address of your website under
**From your website**: every song it has, those from `SONGS_DIR` included, is downloaded and plays offline. The website must
use https. It must also be reachable without a password. Set the repository variable `SITE_URL` to build the address into the app.

Release: `git tag v1.2.3 && git push origin v1.2.3`. The **Android APK** workflow
(`.github/workflows/android.yml`) creates a draft release, builds and signs the APK with the version
from the tag, attaches `klaviatura.apk`, then publishes the release. If the build fails, the
draft stays; delete it (or fix and re-run the workflow) before reusing the tag. Running the workflow
by hand makes a test build: the APK is a run artifact and no release is touched.

Updates: on start the app asks GitHub for the latest published release (`src/lib/updater.svelte.ts`). If its tag
is newer than the installed version it shows an "Update" bar, downloads the APK and opens Android's
install screen. The APK is kept (and a broken download resumes), so switching away doesn't start over. The first time, Android asks you to allow "Install unknown apps" for the app. This
needs the repo's releases to be readable without a login (public repo) and the same signing key on
every release. Install the first APK by hand from the release page.

Until v0.3 the app was called Piano Practice (`dev.sandoramix.pianopractice`). Klaviatura has its own app id
(`dev.sandoramix.klaviatura`), so Android installs it next to the old app, which no longer updates. Progress does not
move by itself: make a backup in the old app (Settings → Saves) and restore it in Klaviatura.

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

`icon/` holds the launcher icon layers; the website uses `static/icon.svg` and the PNG files next to it. `src-tauri/` is the Rust shell, `android-overlay/` the Kotlin that `scripts/patch-android.mjs` copies
into the generated project, `npm run stage` builds the pages into `app-dist/`.

## Search engines

The landing page, the songs, the course and the exercises may be indexed. The server writes a title, a description, a
canonical address and a preview picture (`static/og.png`) into each page (`src/lib/server/seo.ts`), and lists them in
`/sitemap.xml`. Your own data (Today, Progress, Settings), the playing screens and the API send `X-Robots-Tag: noindex`.

Songs from `SONGS_DIR` are never named in any of this. They are still open to anyone who has the address of the site.
`/robots.txt` also asks crawlers that collect text to train AI to stay away.

If pages still answer with `noindex`, look for an `X-Robots-Tag` added by the proxy in front (Coolify, Traefik, Cloudflare).

## About the bundled MIDI files

Most pieces are public-domain compositions, typeset by volunteers of the Mutopia Project, Wikipedia and Wikimedia
Commons. Each keeps its own licence: see [static/songs/SOURCES.md](static/songs/SOURCES.md).
Songs under copyright do not belong in this repository: see *Your own songs on the server*.

## License

MIT for the code, see `LICENSE`. The bundled MIDI files are not covered. The hand models in `static/hands` come from [webxr-input-profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT, see `static/hands/LICENSE.txt`).
