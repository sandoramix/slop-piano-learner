<script lang="ts">
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import Check from '@lucide/svelte/icons/check';
  import { KEYS, SIGHT_LEVELS } from '../lib/generate';
  import { LESSONS, nextLesson } from '../lib/curriculum';
  import { input } from '../lib/input.svelte';
  import { say, songTitle, tell } from '../lib/names.svelte';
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
    ...(lessonDone('lh5') ? [{ id: 'warm', title: `Warm up in ${say(KEYS[pc])} major`, sub: scale === 'major' ? 'Scale, hands together' : 'Five-finger pattern', min: 3, to: href('drill', `scales/${scale}/${pc}`) }] : []),
    ...(next ? [{ id: 'lesson', title: tell(next.title), sub: tell(next.goal), min: next.min, to: href('lesson', next.id) }] : []),
    ...(due ? [{ id: 'review', title: `Review: ${tell(due.title)}`, sub: 'It is due again, so it sticks', min: 3, to: href('lesson', due.id) }] : []),
    ...(lessonDone('treble') ? [{ id: 'sight', title: 'Read something new', sub: `Level ${progress.sight.level}: ${SIGHT_LEVELS[progress.sight.level - 1].toLowerCase()}`, min: 2, to: href('drill', 'sight') }] : []),
    song ? { id: 'song', title: songTitle(song[0]), sub: songBad ? `${plural(songBad, 'bar')} still need work` : 'Keep it in your fingers', min: 6, to: href('play', song[0]) }
      : { id: 'song', title: 'Play a song', sub: 'Mary Had a Little Lamb uses five notes', min: 4, to: href('play', 'b:Mary Had a Little Lamb') },
  ]);
  const first = $derived(plan.find(p => !isDone(p.id)));
  const week = $derived(Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { d: d.toLocaleDateString(undefined, { weekday: 'narrow' }), full: d.toLocaleDateString(undefined, { weekday: 'long' }), min: minutesOn(daysAgo(6 - i)) }; }));
  const left = $derived(plan.filter(p => !isDone(p.id)).reduce((a, p) => a + p.min, 0));
  const headline = $derived(!Object.keys(progress.lessons).length && !song ? 'Let’s play the piano' : !first ? 'Bravo. Done for today' : run > 1 ? `${run} days in a row. Keep it going` : 'Your piano is waiting');
</script>

<div class="page">
  <section class="hero">
    <div class="say">
      <h1>{headline}</h1>
      <p>{first ? `${plural(left, 'minute')} to go today. Start with this:` : 'Everything on the list is finished. Anything more is for fun.'}</p>
      {#if first}<a class="cta" href={first.to}><span><b>{first.title}</b><small>{first.sub}</small></span><ArrowRight size={26} /></a>
      {:else}<a class="cta" href={href('songs')}><span><b>Play something you love</b><small>Pick any song</small></span><ArrowRight size={26} /></a>{/if}
    </div>
    <div class="goal">
      <!-- the last seven days: light rising from piano keys, as high as the minutes played -->
      <ol class="week">{#each week as d, i (i)}<li class={{ now: i === 6 }} aria-label="{d.full}: {d.min} minutes"><span class="beam"><i style:height="{Math.min(100, d.min / prefs.goal * 100)}%"></i></span><span class="key">{d.d}</span></li>{/each}</ol>
      <p class="num"><b>{min}</b> of {prefs.goal} min today</p>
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
      </a></li>
    {/each}
  </ol>
  {#if offerApk()}<p class="small muted">On Android, <a href={APK_URL}>install the app</a>. It can also listen to what other apps play.</p>{/if}
</div>

<style>
  .hero { background: var(--hero); color: #fff; border-radius: 24px; padding: clamp(22px, 4vw, 44px); display: grid; grid-template-columns: 1.4fr 1fr; gap: 28px clamp(24px, 5vw, 64px); align-items: end; }
  .say { display: grid; gap: 14px; justify-items: start; } h1 { font-size: clamp(2.3rem, 6vw, 4rem); line-height: 1; font-weight: 800; letter-spacing: -.03em; }
  .cta { display: flex; align-items: center; justify-content: space-between; gap: 22px; background: #fff; color: #8f0b35; border-radius: 16px; padding: 14px 20px; text-decoration: none; min-width: min(340px, 100%); margin-top: 6px; line-height: 1.25; }
  .cta span { display: grid; } .cta b { font-size: 1.25rem; } .cta small { font-size: .95rem; color: #76495a; } .cta:hover { background: #fff3ea; } .cta :global(svg) { transition: translate .15s; } .cta:hover :global(svg) { translate: 5px 0; }
  .goal { display: grid; gap: 10px; justify-items: center; } .goal b { font-size: 1.3rem; }
  .week { display: flex; gap: 3px; width: 100%; max-width: 330px; } .week li { flex: 1; }
  .beam { display: flex; align-items: end; height: 110px; padding-inline: 12%; } .beam i { width: 100%; border-radius: 6px 6px 0 0; background: linear-gradient(#ffd27a, #ffb23e); box-shadow: 0 0 22px #ffb23e; }
  .key { display: grid; place-items: end center; height: 58px; padding-bottom: 6px; background: #fff6ef; color: #76495a; border-radius: 0 0 7px 7px; font-size: .95rem; font-weight: 600; } .now .key { background: #ffd27a; color: #4a0620; font-weight: 800; }
  .tip { background: var(--soft); border-radius: 12px; padding: 12px 16px; max-width: none; }
  .plan { background: var(--surface); border-radius: 18px; overflow: hidden; } .plan li + li { border-top: 1px solid var(--soft); }
  .plan a { display: flex; align-items: center; gap: 16px; padding: 16px clamp(14px, 3vw, 24px); text-decoration: none; }
  .plan a:hover b { text-decoration: underline; text-underline-offset: 3px; }
  .tx { flex: 1; display: grid; min-width: 0; } .done b { color: var(--muted); font-weight: 500; } .first .tick { border-color: var(--go); }
  .tick { width: 28px; height: 28px; flex: none; border: 2px solid var(--line); border-radius: 50%; display: grid; place-items: center; } .done .tick { background: var(--ok); border-color: var(--ok); color: var(--surface); }
  @media (max-width: 760px) { .hero { grid-template-columns: 1fr; } .cta { width: 100%; } .beam { height: 64px; } .goal { justify-items: start; } }
</style>