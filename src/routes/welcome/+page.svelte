<script lang="ts">
  // What this is, for someone who has never seen it. The piano at the top is the real practice screen.
  import { onDestroy } from 'svelte';
  import { asset } from '$app/paths';
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import { LESSONS, nextLesson } from '#lib/curriculum.ts';
  import { DRILLS } from '#lib/catalog.ts';
  import { fingerAll } from '#lib/fingering.ts';
  import { say } from '#lib/names.svelte.ts';
  import { player } from '#lib/player.svelte.ts';
  import { href } from '#lib/nav.ts';
  import { simpleScore, type Score } from '#lib/score.ts';
  import { allSongs, lessonDone, openSong, prefs } from '#lib/store.svelte.ts';
  import { pcName } from '#lib/util.ts';
  import { APK_URL, AUTHOR_URL, offerApk } from '#lib/updater.svelte.ts';
  import Aurora from '#ui/Aurora.svelte';
  import Preview from '#ui/Preview.svelte';
  import Row from '#ui/Row.svelte';
  import SongRow from '#ui/SongRow.svelte';
  import Stage from '#ui/Stage.svelte';

  const TUNE = 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4', KEY: Record<string, string> = { C: 'A', D: 'S', E: 'D', F: 'F', G: 'G' };
  let won = $state(false);
  function begin() {
    const sc = simpleScore('Ode to Joy', TUNE); fingerAll(sc); won = false;
    player.load(sc); player.metro = false; player.setMode('free'); player.onFinish = () => { won = true; };   // free: as fast or slow as you like
  }
  begin(); onDestroy(() => { player.unload(); prefs.seen = true; });
  const due = $derived((void player.stepNo, player.current()[0])), typing = matchMedia('(hover: hover)').matches;

  const SHOW = 'm:Щедрик (М. Леонтович)';
  const picks = $derived.by(() => { const all = allSongs(), easy = [SHOW, 'b:Ode to Joy', 'b:Für Elise (opening)', 'b:Minuet in G (first part)'], slavic = all.filter(s => s.group === 'slavic' && s.id !== SHOW).slice(0, 2); return [...easy.map(i => all.find(s => s.id === i)), ...slavic].filter(s => !!s); });
  let piece = $state.raw<Score | null>(null); openSong('b:Minuet in G (first part)').then(s => (piece = s), () => {});
  const first = nextLesson(lessonDone) ?? LESSONS[0], again = lessonDone(LESSONS[0].id);
</script>

<Aurora />
<div class="page">
  <header><a class="brand" href={href('welcome')}><img src={asset('icon.svg')} alt="" width="30" height="30"> Piano Practice</a><a class="btn" href={href('today')}>Open the app</a></header>

  <section class="hero">
    <h1>Learn piano by playing it</h1>
    <div><p>The app shows which key comes next and which finger to use. It listens, and waits until you get it right. Free, no account.</p>
      <div class="row"><a class="btn go big" href={href('lesson', first.id)}>{again ? 'Next lesson' : 'Start lesson 1'} <ArrowRight size={18} /></a><a class="btn big" href={href('songs')}>See the songs</a></div></div>
  </section>
  <section class="try lacquer" aria-label="Try it">
    <p class="say" aria-live="polite">{#if won}<b>That was Ode to Joy.</b> <button onclick={begin}>Play it again</button>
      {:else if due}<b>Try it: play {say(pcName(due.midi))} with finger {due.f}.</b> <span class="muted">Click the yellow key{#if typing}, or press <kbd>{KEY[pcName(due.midi)]}</kbd>{/if}.</span>{/if}</p>
    <Stage view="falling" tall={false} />
  </section>

  <section class="two"><div class="text"><h2>See where your hand goes next</h2>
      <p>Knowing the note does not help if the hand is in the wrong place. Here both hands are drawn on the keys. An outline shows the next position before you need it, with the move in words: thumb under, or three keys to the right.</p></div>
    <div class="shot lacquer">{#if piece}<Preview score={piece} id="b:Minuet in G (first part)" />{/if}</div></section>

  <section class="cols">
    <div><h2>{allSongs().length} pieces to play</h2><p class="muted">Ukrainian and Slavic music, classics, and your own MusicXML or MIDI files. Press play to hear one.</p>
      <div class="list">{#each picks as s (s.id)}<SongRow {s} />{/each}</div><a class="btn" href={href('songs')}>All songs</a></div>
    <div><h2>What is inside</h2><p class="muted">The app plans about fifteen minutes a day. You can change that.</p>
      <div class="list">
        <Row href={href('today')} title="Today" sub="A short plan: warm-up, lesson, review, your song" />
        <Row href={href('learn')} title="Course" sub="{LESSONS.length} short lessons, from the first key to improvising" />
        <Row href={href('practice')} title="Exercises" sub="{DRILLS.length} kinds: scales, chords, reading, rhythm, ear" />
        <Row href={href('progress')} title="Progress" sub="Practice time, reading level, notes that need work" />
        <Row href={href('settings', 'display')} title="Your way" sub="Do Re Mi or C D E, sheet music or falling notes" />
      </div></div>
  </section>

  <section class="two flip"><h2>How to start</h2>
    <ol><li><b>Connect your piano.</b> By USB or Bluetooth (MIDI), or put the phone on it and let the microphone listen.</li>
      <li><b>No piano nearby?</b> Tap the keys on screen, or use the letters A to K on a computer.</li>
      <li><b>Play what lights up.</b> First without any hurry. When the keys are right, switch to “In time” and it checks your rhythm too.</li></ol></section>

  <section class="two flip"><h2>Good to know</h2>
    <dl><dt>What does it cost?</dt><dd>Nothing. No ads, no paid version, no trial.</dd>
      <dt>Where does my data go?</dt><dd>Nowhere. Progress and sound stay in this browser. You can save a backup file.</dd>
      <dt>Does it work offline?</dt><dd>Yes, once it has loaded. {#if offerApk()}There is also an <a href={APK_URL}>Android app</a>.{/if}</dd>
      <dt>Who made it?</dt><dd><a href={AUTHOR_URL} target="_blank" rel="noopener author">sandoramix</a>, to learn the piano.</dd></dl></section>

  <section class="end"><h2>Your first lesson takes {LESSONS[0].min} minutes</h2><a class="btn go big" href={href('lesson', first.id)}>{again ? 'Next lesson' : 'Start lesson 1'} <ArrowRight size={18} /></a></section>
</div>

<style>
  .page { max-width: 1160px; margin: 0 auto; padding: 0 var(--pad) 72px; display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(56px, 9vw, 104px); }
  header { display: flex; justify-content: space-between; align-items: center; padding: calc(16px + env(safe-area-inset-top)) 0 0; margin-bottom: calc(-1 * clamp(20px, 5vw, 64px)); } .brand { display: flex; align-items: center; gap: 10px; font-weight: 650; text-decoration: none; } .brand img { border-radius: 7px; }
  .hero { display: grid; grid-template-columns: 1.1fr 1fr; gap: 24px 48px; align-items: end; } h1 { font-size: clamp(2.4rem, 5.6vw, 4.25rem); line-height: 1.02; letter-spacing: -.035em; } .hero p { font-size: 1.125rem; color: var(--muted); } .hero .row { margin-top: 20px; }
  h2 { font-size: clamp(1.5rem, 2.8vw, 2.1rem); letter-spacing: -.02em; line-height: 1.12; }
  .try { margin-top: calc(-1 * clamp(28px, 5vw, 68px)); border-radius: 16px; overflow: hidden; border: 1px solid var(--line); box-shadow: 0 0 80px rgb(130 60 240 / .28); } .try :global(.stage) { height: clamp(300px, 46vh, 460px); }
  .say { max-width: none; min-height: 60px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 10px 20px; border-bottom: 1px solid var(--line); }
  .two { display: grid; grid-template-columns: 1fr 1.5fr; gap: 24px 48px; align-items: center; } .flip { align-items: start; } .text { display: grid; gap: 14px; } .text p, dd, li { color: var(--muted); }
  .shot { border-radius: 16px; overflow: hidden; border: 1px solid var(--line); min-height: 260px; } @media (max-width: 820px) { .shot { min-height: 0; } }
  .cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px 56px; } .cols > div { display: grid; gap: 10px; align-content: start; justify-items: start; } .list { width: 100%; margin-block: 6px; }
  ol { counter-reset: n; display: grid; gap: 18px; } li { counter-increment: n; position: relative; padding-left: 48px; max-width: 62ch; } li::before { content: counter(n); position: absolute; left: 0; top: -2px; width: 30px; height: 30px; display: grid; place-items: center; border-radius: 50%; background: var(--go); color: var(--on-go); font-weight: 650; font-size: .9rem; } li b, dt { color: var(--ink); font-weight: 650; }
  dl { margin: 0; display: grid; grid-template-columns: 13em 1fr; gap: 14px 20px; } dd { margin: 0; }
  .end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 20px; border-top: 1px solid var(--line); padding-top: 40px; }
  @media (max-width: 820px) { .hero, .two, .cols { grid-template-columns: minmax(0, 1fr); } dl { grid-template-columns: 1fr; gap: 2px; } dd { margin-bottom: 14px; } }
</style>