<script lang="ts">
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import Check from '@lucide/svelte/icons/check';
  import { KEYS, SIGHT_LEVELS } from '../lib/generate';
  import { LESSONS, nextLesson } from '../lib/curriculum';
  import { input } from '../lib/input.svelte';
  import { href } from '../lib/router.svelte';
  import { dayKey, daysAgo, isDone, lessonDone, minutesOn, prefs, progress, streak } from '../lib/store.svelte';
  import { APK_URL, offerApk } from '../lib/updater.svelte';
  import { plural } from '../lib/util';

  const next = $derived(nextLesson(lessonDone));
  const due = $derived(LESSONS.filter(l => progress.lessons[l.id]?.due <= Date.now()).sort((a, b) => progress.lessons[a.id].due - progress.lessons[b.id].due)[0]);
  const min = $derived(minutesOn(dayKey())), run = $derived(streak());
  // a different key every day, adding keys as the course goes on
  const known = $derived(lessonDone('minor') ? 12 : lessonDone('fmajor') ? 5 : lessonDone('gmajor') ? 2 : 1);
  const pc = $derived([0, 7, 5, 2, 9, 10, 4, 3, 11, 8, 6, 1][Math.floor(Date.now() / 864e5) % known]), scale = $derived(lessonDone('cscale') ? 'major' : 'five');
  const song = $derived(Object.entries(progress.songs).sort((a, b) => b[1].last - a[1].last)[0]);
  const songBad = $derived(song ? Object.keys(song[1].errs).length : 0);

  interface Item { id: string; title: string; sub: string; min: number; to: string }
  const plan = $derived<Item[]>([
    ...(lessonDone('lh5') ? [{ id: 'warm', title: `Warm up in ${KEYS[pc]} major`, sub: scale === 'major' ? 'Scale, hands together' : 'Five-finger pattern', min: 3, to: href('drill', `scales/${scale}/${pc}`) }] : []),
    ...(next ? [{ id: 'lesson', title: next.title, sub: next.goal, min: next.min, to: href('lesson', next.id) }] : []),
    ...(due ? [{ id: 'review', title: `Review: ${due.title}`, sub: 'It is due again, so it sticks', min: 3, to: href('lesson', due.id) }] : []),
    ...(lessonDone('treble') ? [{ id: 'sight', title: 'Read something new', sub: `Level ${progress.sight.level}: ${SIGHT_LEVELS[progress.sight.level - 1].toLowerCase()}`, min: 2, to: href('drill', 'sight') }] : []),
    song ? { id: 'song', title: song[0].slice(2), sub: songBad ? `${plural(songBad, 'bar')} still need work` : 'Keep it in your fingers', min: 6, to: href('play', song[0]) }
      : { id: 'song', title: 'Play a song', sub: 'Mary Had a Little Lamb uses five notes', min: 4, to: href('play', 'b:Mary Had a Little Lamb') },
  ]);
  const first = $derived(plan.find(p => !isDone(p.id)));
  const week = $derived(Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { d: d.toLocaleDateString(undefined, { weekday: 'narrow' }), full: d.toLocaleDateString(undefined, { weekday: 'long' }), min: minutesOn(daysAgo(6 - i)) }; }));
</script>

<div class="page">
  <section class="top">
    <div class="stack">
      <h1>{!Object.keys(progress.lessons).length && !song ? 'Let’s play the piano' : first ? 'Today’s practice' : 'Done for today'}</h1>
      <p class="muted">{first ? `${plural(plan.filter(p => !isDone(p.id)).reduce((a, p) => a + p.min, 0), 'minute')}, in this order. Skip whatever you like.` : 'Everything on the list is finished. Anything more is for fun.'}</p>
    </div>
    <div class="goal" title="{min} of {prefs.goal} minutes">
      <div class="num"><b>{min}</b> of {prefs.goal} min{run > 1 ? ` · ${run} days in a row` : ''}</div>
      <!-- the last seven days as piano keys, filled by minutes played -->
      <ol class="week">{#each week as d, i (i)}<li aria-label="{d.full}: {d.min} minutes"><span class="key"><i style:height="{Math.min(100, d.min / prefs.goal * 100)}%"></i></span><span class={['small', { now: i === 6 }]}>{d.d}</span></li>{/each}</ol>
    </div>
  </section>

  {#if !input.listening}
    <p class="tip">Tip: connect your piano first (top right), so the app can hear you. You can also click the keys on screen.</p>
  {/if}

  <ol class="plan">
    {#each plan as p (p.id)}
      <li class={{ done: isDone(p.id), first: p === first }}><a href={p.to}>
        <span class="tick">{#if isDone(p.id)}<Check size={20} strokeWidth={3} />{/if}</span>
        <span class="tx"><b>{p.title}</b><span class="muted">{p.sub}</span></span>
        <span class="muted num">{p.min} min</span>
        {#if p === first}<span class="btn go">Start <ArrowRight size={18} /></span>{/if}
      </a></li>
    {/each}
  </ol>
  {#if offerApk()}<p class="small muted">On Android, <a href={APK_URL}>install the app</a>. It can also listen to what other apps play.</p>{/if}
</div>

<style>
  .top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 20px 40px; }
  .goal { display: grid; gap: 8px; }
  .week { display: flex; gap: 3px; } .week li { display: grid; justify-items: center; gap: 3px; } .now { font-weight: 800; }
  .key { width: 32px; height: 62px; background: var(--key-white); border: 1px solid var(--key-line); border-radius: 0 0 6px 6px; display: flex; align-items: end; overflow: hidden; } .key i { width: 100%; background: var(--ok); }
  .tip { background: var(--soft); border-radius: 12px; padding: 12px 16px; max-width: none; }
  .plan { background: var(--surface); border-radius: 16px; overflow: hidden; } .plan li + li { border-top: 1px solid var(--soft); }
  .plan a { display: flex; align-items: center; gap: 16px; padding: 16px clamp(14px, 3vw, 24px); text-decoration: none; }
  .plan a:hover b { text-decoration: underline; text-underline-offset: 3px; }
  .first a { padding-block: 24px; } .first b { font-size: 1.35rem; line-height: 1.2; }
  .tx { flex: 1; display: grid; min-width: 0; } .done b { color: var(--muted); font-weight: 500; }
  .tick { width: 28px; height: 28px; flex: none; border: 2px solid var(--line); border-radius: 50%; display: grid; place-items: center; } .done .tick { background: var(--ok); border-color: var(--ok); color: var(--surface); }
  @media (max-width: 520px) { .first a { flex-wrap: wrap; } .first .btn { flex-basis: 100%; } }
</style>
