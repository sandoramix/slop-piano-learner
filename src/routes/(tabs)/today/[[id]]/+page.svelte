<script lang="ts">
  import Flame from '@lucide/svelte/icons/flame';
  import Check from '@lucide/svelte/icons/check';
  import { KEYS, SIGHT_LEVELS } from '#lib/generate.ts';
  import { LESSONS, nextLesson } from '#lib/curriculum.ts';
  import { say, songTitle, tell } from '#lib/names.svelte.ts';
  import { page } from '$app/state';
  import { href } from '#lib/nav.ts';
  import { dayKey, daysAgo, isDone, lessonDone, minutesOn, prefs, progress, songInfo, streak } from '#lib/store.svelte.ts';
  import { APK_URL, offerApk } from '#lib/updater.svelte.ts';
  import { plural } from '#lib/util.ts';
  import Drill from '#ui/detail/Drill.svelte';
  import Lesson from '#ui/detail/Lesson.svelte';
  import Song from '#ui/detail/Song.svelte';
  import Row from '#ui/Row.svelte';
  import Split from '#ui/Split.svelte';
  const arg = $derived(page.params.id ?? '');

  const next = $derived(nextLesson(lessonDone));
  const due = $derived(LESSONS.filter(l => progress.lessons[l.id]?.due <= Date.now()).sort((a, b) => progress.lessons[a.id].due - progress.lessons[b.id].due)[0]);
  const min = $derived(minutesOn(dayKey())), run = $derived(streak());
  // a different key every day, adding keys as the course goes on
  const known = $derived(lessonDone('minor') ? 12 : lessonDone('fmajor') ? 5 : lessonDone('gmajor') ? 2 : 1);
  const pc = $derived([0, 7, 5, 2, 9, 10, 4, 3, 11, 8, 6, 1][Math.floor(Date.now() / 864e5) % known]), scale = $derived(lessonDone('cscale') ? 'major' : 'five');
  const last = $derived(Object.entries(progress.songs).filter(([id]) => songInfo(id)).sort((a, b) => b[1].last - a[1].last)[0]);
  const song = $derived(last?.[0] ?? 'b:Mary Had a Little Lamb'), bad = $derived(last ? Object.keys(last[1].errs).length : 0);

  interface Item { id: string; title: string; sub: string; min: number; show: 'lesson' | 'drill' | 'song'; what: string; preset?: string }
  const plan = $derived<Item[]>([
    ...(lessonDone('lh5') ? [{ id: 'warm', title: `Warm up in ${say(KEYS[pc])} major`, sub: scale === 'major' ? 'Scale, hands together' : 'Five-finger pattern', min: 3, show: 'drill' as const, what: 'scales', preset: `scales/${scale}/${pc}` }] : []),
    ...(next ? [{ id: 'lesson', title: tell(next.title), sub: 'New lesson', min: next.min, show: 'lesson' as const, what: next.id }] : []),
    ...(due ? [{ id: 'review', title: tell(due.title), sub: 'Review, so it sticks', min: 3, show: 'lesson' as const, what: due.id }] : []),
    ...(lessonDone('treble') ? [{ id: 'sight', title: 'Read something new', sub: `Level ${progress.sight.level}: ${SIGHT_LEVELS[progress.sight.level - 1].toLowerCase()}`, min: 2, show: 'drill' as const, what: 'sight' }] : []),
    { id: 'song', title: songTitle(song), sub: bad ? `Song, ${plural(bad, 'bar')} still need work` : last ? 'Song, keep it in your fingers' : 'Your first song, five notes', min: 6, show: 'song', what: song },
  ]);
  const left = $derived(plan.filter(p => !isDone(p.id))), cur = $derived(plan.find(p => p.id === arg) ?? left[0] ?? plan[0]);
  const week = $derived(Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { d: d.toLocaleDateString(undefined, { weekday: 'narrow' }), full: d.toLocaleDateString(undefined, { weekday: 'long' }), min: minutesOn(daysAgo(6 - i)) }; }));
</script>

<Split title="Today" sub={left.length ? `${plural(left.reduce((a, p) => a + p.min, 0), 'minute')} left. Go from top to bottom.` : 'All done. Anything more is for fun.'} page="today" open={!!arg}>
  {#snippet tools()}
    {@const share = Math.min(1, min / prefs.goal)}
    <div class="goal">
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="27" /><circle class="fill" cx="32" cy="32" r="27" pathLength="100" stroke-dasharray="{share * 100} 100" />{#if share >= 1}<path d="M22 33l7 7 14-15" />{:else}<text x="32" y="39">{min}</text>{/if}</svg>
      <div><b>{share >= 1 ? 'Goal reached' : min ? `${prefs.goal - min} minutes to go` : `${prefs.goal} minutes today`}</b><span class="small muted">{#if run > 1}<Flame size={15} fill="currentColor" /> {run} days in a row{:else if run}Come back tomorrow to start a streak{:else}Two minutes are enough to start a streak{/if}</span></div>
    </div>
  {/snippet}
  {#snippet list()}
    {#each plan as p, i (p.id)}<Row href={href('today', p.id)} title={p.title} sub={p.sub} current={p === cur} done={isDone(p.id)}>
      {#snippet lead()}{#if isDone(p.id)}<Check size={18} strokeWidth={3} aria-label="Done" />{:else}{i + 1}{/if}{/snippet}{#snippet end()}{p.min} min{/snippet}</Row>{/each}
    <h2 class="group">This week</h2>
    <!-- seven piano keys, filled as high as the minutes played -->
    <ol class="week">{#each week as d, i (i)}<li class={{ now: i === 6 }} aria-label="{d.full}: {d.min} minutes"><i style:height="{Math.min(100, d.min / prefs.goal * 100)}%"></i><span>{d.d}</span></li>{/each}</ol>
    {#if offerApk()}<p class="small muted say">On Android, <a href={APK_URL}>install the app</a>. It can also listen to what other apps play.</p>{/if}
  {/snippet}
  {#key cur.id + cur.what}
    {#if cur.show === 'lesson'}<Lesson id={cur.what} />{:else if cur.show === 'song'}<Song id={cur.what} />{:else}<Drill id={cur.what} preset={cur.preset} />{/if}
  {/key}
</Split>
<style>
  .week { display: flex; gap: 2px; margin: 4px 12px 12px; padding: 5px 5px 0; background: var(--stage); border-radius: 8px; padding-bottom: 5px; } .week li { position: relative; flex: 1; height: 84px; background: var(--key-white); border-radius: 2px 2px 5px 5px; overflow: hidden; color: #131315; }
  .week i { position: absolute; inset: auto 0 0; background: var(--right); } .week span { position: absolute; inset: auto 0 5px; text-align: center; font-size: .8125rem; } .now span { font-weight: 800; }
  .goal { display: flex; align-items: center; gap: 14px; padding: 12px; margin-top: 4px; border-radius: 14px; background: linear-gradient(120deg, var(--soft), var(--pick-2)); box-shadow: var(--halo), inset 0 0 0 1px var(--line); } .goal div { display: grid; gap: 1px; } .goal b { font-size: 1.0625rem; font-weight: 650; } .goal span { display: inline-flex; align-items: center; gap: 5px; } .goal :global(.lucide) { color: var(--right-ink); }
  svg { flex: none; overflow: visible; } circle { fill: none; stroke: var(--line); stroke-width: 7; } .fill { filter: drop-shadow(0 0 5px var(--glow)); stroke: var(--go); stroke-linecap: round; rotate: -90deg; transform-origin: center; transition: stroke-dasharray .5s; } text { fill: var(--ink); font: 700 20px var(--font); text-anchor: middle; } path { fill: none; stroke: var(--right-ink); stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
  .say { padding: 0 12px 6px; }
</style>