<script lang="ts">
  // One lesson: read, find, play, answer. Playing steps use the same stage as songs.
  import { untrack } from 'svelte';
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import Play from '@lucide/svelte/icons/play';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import Volume from '@lucide/svelte/icons/volume-2';
  import X from '@lucide/svelte/icons/x';
  import { playPhrase } from '../lib/audio';
  import { COURSE, LESSONS, lessonById, type LessonStep } from '../lib/curriculum';
  import { keepAwake } from '../lib/device.svelte';
  import { fingerAll } from '../lib/fingering';
  import { input } from '../lib/input.svelte';
  import { player } from '../lib/player.svelte';
  import { go, leave } from '../lib/router.svelte';
  import { music } from '../lib/score';
  import { finishLesson, markDone, progress } from '../lib/store.svelte';
  import { say, sayPc, tell } from '../lib/names.svelte';
  import { parseNote, pcName } from '../lib/util';
  import type { Mark } from '../lib/draw/keys';
  import { T } from '../lib/draw/theme';
  import Celebrate from '../ui/Celebrate.svelte';
  import InputButton from '../ui/InputButton.svelte';
  import Keyboard, { fromText } from '../ui/Keyboard.svelte';
  import Sheet from '../ui/Sheet.svelte';
  import Stage from '../ui/Stage.svelte';
  import Links from '../ui/Links.svelte';
  import Stars from '../ui/Stars.svelte';
  import { UNIT_LINKS } from '../lib/catalog';

  let { id }: { id: string } = $props();
  // svelte-ignore state_referenced_locally
  const lesson = lessonById(id), review = !!progress.lessons[id];
  let i = $state(0), finished = $state(0), found = $state(0), wrong = $state<number | null>(null), hint = $state(false), answer = $state(-1), done = $state(false);
  const scores: number[] = [], unit = COURSE.findIndex(u => u.lessons.some(l => l.id === id));
  const step = $derived(lesson?.steps[i]);

  $effect(() => { keepAwake(true); return () => { keepAwake(false); player.unload(); }; });
  $effect(() => {                                                  // entering a step
    const s = lesson?.steps[i]; untrack(() => enter(s));
  });
  function enter(s: LessonStep | undefined) {
    found = 0; wrong = null; hint = false; answer = -1; done = !s || s.k === 'say';
    player.unload(); if (s?.k !== 'play') return;
    const sc = music(s.music); fingerAll(sc); player.load(sc); player.metro = false; player.setMode(s.timed ? 'along' : 'wait');
    player.onFinish = r => { if (r.mode === 'demo') return; if (!s.timed || r.acc >= 0.6) { done = true; scores[i] = Math.max(scores[i] ?? 0, s.timed ? r.stars : r.acc >= 0.95 ? 3 : r.acc >= 0.75 ? 2 : 1); } };
    if (!s.timed) player.toggle();
  }
  $effect(() => input.onPlay(ns => {
    const s = lesson?.steps[i]; if (s?.k !== 'find' || done) return;
    const name = s.ask[found], m = ns[0], ok = ns.some(n => s.exact ? n === parseNote(name) : pcName(n) === name);
    if (ok) { found++; wrong = null; hint = false; if (found >= s.ask.length) { done = true; scores[i] = scores[i] ?? 3; } } else { wrong = m; hint = true; scores[i] = 2; }
  }));
  function next() {
    if (!lesson) return;
    if (i < lesson.steps.length - 1) { i++; return; }
    const got = scores.filter(x => x), stars = got.length ? Math.max(1, Math.round(got.reduce((a, b) => a + b, 0) / got.length)) : 3;
    finishLesson(id, stars); markDone(review ? 'review' : 'lesson'); finished = stars;
  }
  function listen() { const s = step; if (s && 'music' in s && s.music) { player.setRunning(false); player.restart(); playPhrase(music(s.music).notes); } }
  const pickAnswer = (k: number) => { if (step?.k !== 'quiz' || answer === step.ok) return; answer = k; const ok = k === step.ok; scores[i] = ok ? scores[i] ?? 3 : 1; done = ok; };
  const after = $derived(LESSONS[LESSONS.findIndex(l => l.id === id) + 1]);
  const findMarks = $derived.by(() => {
    const m = new Map<number, Mark>(); if (step?.k !== 'find') return m;
    if (wrong !== null) m.set(wrong, { color: T.bad, kind: 'bad' });
    if (hint && !done) for (let k = 48; k < 84; k++) if (pcName(k) === step.ask[found]) m.set(k, { color: T.ok, kind: 'hint' });
    return m;
  });
  function key(e: KeyboardEvent) {
    if (document.querySelector('dialog[open]')) return;
    if (e.code === 'Enter' && done && !(e.target as HTMLElement).closest('button, a')) next();
    else if (e.code === 'Space' && step?.k === 'play' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); if (!e.repeat) player.toggle(); }
  }
</script>
<svelte:window onkeydown={key} />

{#if !lesson}
  <div class="page"><h1>There is no such lesson</h1><p><button onclick={() => go('learn')}>All lessons</button></p></div>
{:else}
<div class="lesson">
  <header>
    <button class="icon plain" aria-label="Leave the lesson" onclick={() => leave('learn', id)}><X size={22} /></button>
    <div class="name"><b>{tell(lesson.title)}</b><span class="small muted">{COURSE.find(u => u.lessons.includes(lesson))!.title}</span></div>
    <ol class="bar" aria-label="Step {i + 1} of {lesson.steps.length}">{#each lesson.steps as _, k (k)}<li class={{ past: k < i || !!finished, cur: k === i && !finished }}></li>{/each}</ol>
    <InputButton />
  </header>
  {#if finished}
    <Celebrate />
    <div class="end"><Stars n={finished} size={44} /><h1>{tell(lesson.title)}: done</h1><p class="muted">It comes back for a short review in a few days, so it sticks.</p>
      <div class="row">{#if after}<button class="go big" onclick={() => go('lesson', after.id)}>Next: {tell(after.title)}</button>{/if}<button class="big" onclick={() => go('today')}>Back to today</button></div>
      <div class="goes"><Links drills={UNIT_LINKS[unit].drills} songs={UNIT_LINKS[unit].songs} /></div></div>
  {:else if step}
    {#key i}
    <div class={['body', { playing: step.k === 'play' }]}>
      {#if step.k === 'say'}
        <div class="text"><h1>{tell(step.h)}</h1>{#each step.p as p (p)}<p class="lead">{tell(p)}</p>{/each}</div>
        {#if step.music}<div class="panel paper"><Sheet score={music(step.music)} scale={1.25} /></div>{/if}
      {:else if step.k === 'find'}
        <div class="text"><h1>{tell(step.h)}</h1>
          <p class="ask" aria-live="polite">{#each step.ask as a, k (k)}<span class={{ ok: k < found, cur: k === found }}>{say(a)}</span>{/each}</p>
          <p class="muted">{done ? 'All found.' : wrong !== null ? `That was ${sayPc(wrong)}. The right keys are marked now.` : `Play ${say(step.ask[found])}.`}</p></div>
      {:else if step.k === 'quiz'}
        <div class="text"><h1>{tell(step.q)}</h1></div>
        {#if step.music}<div class="panel paper small-paper"><Sheet score={music(step.music)} scale={1.5} /></div>{/if}
        <div class="answers">{#each step.a as a, k (a)}<button class={['big', { on: answer === k && k === step.ok, no: answer === k && k !== step.ok }]} onclick={() => pickAnswer(k)}>{tell(a)}</button>{/each}</div>
        <p class="lead" aria-live="polite">{answer === step.ok ? tell(step.why) : answer >= 0 ? 'Not that one. Try again.' : ''}</p>
      {:else}
        <div class="text side"><h1>{tell(step.h)}</h1><p>{tell(step.tip)}</p>
          <div class="row">
            {#if step.timed || !player.running}<button class={{ go: !done }} onclick={() => { if (player.result) player.restart(); player.toggle(); }}>{#if player.result}<RotateCcw size={18} /> Again{:else}<Play size={18} /> {player.running ? 'Pause' : 'Start'}{/if}</button>{/if}
            <button onclick={listen}><Volume size={18} /> Listen</button>
            {#if player.result}{@const r = player.result}<span class="row" role="status"><Stars n={step.timed ? r.stars : (scores[i] ?? 1)} />{step.timed ? `${r.hit} of ${r.total} in time` : r.wrong ? `${r.wrong} wrong keys` : 'No wrong keys'}{#if step.timed && !done}. Get 60% to move on, or skip.{/if}</span>{:else if player.feedback}<b class="fb">{player.feedback.text}</b>{/if}
          </div></div>
        <Stage view="both" />
      {/if}
      {#if step.k === 'say' && step.keys}{@const k = fromText(step.keys)}<div class="kbd"><Keyboard marks={k.marks} hands={k.hands} lo={k.lo} hi={k.hi} labels="all" /></div>
      {:else if step.k === 'find'}<div class="kbd"><Keyboard marks={findMarks} lo={48} hi={83} labels="none" /></div>{/if}
    </div>
    {/key}
    <footer>
      {#if i}<button class="plain" onclick={() => i--}>Back</button>{/if}<span></span>
      {#if !done}<button class="plain" onclick={() => { done = true; next(); }}>Skip</button>{/if}
      <button class="go big" disabled={!done} onclick={next}>{i === lesson.steps.length - 1 ? 'Finish' : 'Next'} <ArrowRight size={20} /></button>
    </footer>
  {/if}
</div>
{/if}

<style>
  .lesson { height: 100dvh; display: flex; flex-direction: column; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  header { display: grid; grid-template-columns: auto minmax(0, 1fr) minmax(120px, 420px) minmax(0, 1fr); align-items: center; gap: 12px; padding: 8px 12px 8px 8px; border-bottom: 1px solid var(--line); } header > :global(button:last-of-type) { justify-self: end; }
  .name { display: grid; line-height: 1.3; min-width: 0; } .name > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar { display: flex; gap: 4px; } .bar li { flex: 1; height: 6px; border-radius: 3px; background: var(--soft); } .bar .past { background: var(--ok); } .bar .cur { background: var(--ink); }
  .body { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow-y: auto; background: var(--surface); }
  .body > :not(.kbd, :global(.stage), .side) { width: 100%; max-width: 760px; margin-inline: auto; padding-inline: var(--pad); }
  .text { display: grid; gap: 12px; margin-top: auto; padding-top: 20px; } .body:has(.kbd) .text { margin-block: auto; padding-bottom: 20px; } .body:not(:has(.kbd)):not(.playing)::after { content: ''; margin-bottom: auto; }
  .playing { overflow: hidden; } .playing h1 { font-size: 1.25rem; } .side { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px 24px; padding: 14px var(--pad); margin: 0; } .side h1, .side p { grid-column: 1; } .side .row { grid-area: 1 / 2 / 3 / 3; justify-content: flex-end; }
  .lead { font-size: 1.1875rem; } p.lead { min-height: 1.5em; }
  .paper { flex: none; padding-block: 12px 24px; } .small-paper { max-width: 420px !important; }
  .kbd { flex: none; }
  .ask { display: flex; flex-wrap: wrap; gap: 8px; font-weight: 650; font-size: 1.25rem; } .ask span { min-width: 2.4em; text-align: center; padding: 5px 8px; border-radius: var(--r); border: 1px solid var(--line); color: var(--muted); } .ask .cur { background: var(--go); border-color: var(--go); color: var(--on-go); } .ask .ok { background: var(--ok-soft); border-color: var(--ok); color: var(--ink); }
  .answers { display: flex; flex-wrap: wrap; gap: 10px; padding-block: 20px; } .answers button { min-width: 7em; } .answers .on { border-color: var(--ok); box-shadow: inset 0 0 0 1px var(--ok); background: var(--ok-soft); } .no { border-color: var(--bad); color: var(--bad); }
  .fb { color: var(--ok); }
  footer { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-top: 1px solid var(--line); } footer span { flex: 1; }
  .end { position: relative; z-index: 5; flex: 1; overflow-y: auto; width: 100%; max-width: 860px; margin: auto; display: grid; align-content: safe center; gap: 16px; padding: var(--pad); } .goes { margin-top: 24px; }
  @media (max-width: 700px) { header { grid-template-columns: auto minmax(0, 1fr) auto; } .bar { grid-area: 2 / 1 / 3 / 4; } .side { grid-template-columns: 1fr; } .side .row { grid-area: auto; justify-content: flex-start; } }
  @media (max-height: 480px) { .playing .text p { display: none; } .text { gap: 8px; padding-top: 8px; } .body:has(.kbd) .text { padding-bottom: 8px; } header, footer { padding-block: 3px; } footer .big { min-height: 38px; } }
</style>