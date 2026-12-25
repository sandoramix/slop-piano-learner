<script lang="ts">
  import { LESSONS } from '#lib/curriculum.ts';
  import { SIGHT_LEVELS } from '#lib/generate.ts';
  import { page } from '$app/state';
  import { href } from '#lib/nav.ts';
  import { dayKey, daysAgo, lessonDone, minutesOn, prefs, progress, streak } from '#lib/store.svelte.ts';
  import { plural } from '#lib/util.ts';
  import { sayNote, songTitle } from '#lib/names.svelte.ts';
  import { COURSE } from '#lib/curriculum.ts';
  import Detail from '#ui/Detail.svelte';
  import Row from '#ui/Row.svelte';
  import Split from '#ui/Split.svelte';
  import Stars from '#ui/Stars.svelte';
  const arg = $derived(page.params.id ?? '');

  const days = $derived(Array.from({ length: 28 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 27 + i); return { key: dayKey(d), min: minutesOn(daysAgo(27 - i)), notes: progress.days[dayKey(d)]?.notes ?? 0, text: d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) }; }));
  const top = $derived(Math.max(prefs.goal * 1.2, ...days.map(d => d.min))), sum = $derived(days.reduce((a, d) => a + d.min, 0));
  let day = $state<number | null>(null);
  const songs = $derived(Object.entries(progress.songs).sort((a, b) => b[1].last - a[1].last));
  const hist = $derived(progress.sight.hist.slice(-40));
  let hs = $state<number | null>(null);
  const px = (i: number) => (hist.length < 2 ? 50 : 1 + i / (hist.length - 1) * 98), py = (l: number) => 96 - (l - 1) / 9 * 92;
  const weak = $derived(Object.entries(progress.drills).filter(([k, d]) => k.startsWith('read:') && d.n >= 2 && (d.ok < 0.8 || d.ms > 4000)).sort((a, b) => a[1].ok - b[1].ok || b[1].ms - a[1].ms).slice(0, 6).map(([k, d]) => ({ n: sayNote(+k.split(':')[2]), h: k.split(':')[1], ok: d.ok, ms: d.ms })));
  const done = $derived(LESSONS.filter(l => lessonDone(l.id)).length);
  const PARTS = $derived([['time', 'Practice time', `${sum} min in four weeks`], ['course', 'Course', `${done} of ${LESSONS.length} lessons`], ['songs', 'Songs', plural(songs.length, 'song') + ' played'], ['reading', 'Reading', `Sight reading level ${progress.sight.level}`]]), part = $derived(PARTS.find(p => p[0] === arg)?.[0] ?? 'time');
</script>
<Split title="Progress" sub="Stored in this browser only" page="progress" open={!!arg}>
  {#snippet list()}{#each PARTS as [id, title, sub] (id)}<Row href={href('progress', id)} {title} {sub} current={id === part} />{/each}
    <p class="small muted note"><a href={href('settings', 'backup')}>Backup and reset</a></p>{/snippet}
  {#if part === 'time'}<Detail title="Practice time" text={day !== null ? `${days[day].text}: ${days[day].min} min, ${plural(days[day].notes, 'note')}` : `${sum} minutes in the last four weeks${streak() > 1 ? `, ${streak()} days in a row` : ''}.`}>
    <section><div class="bars" role="group" aria-label="Minutes per day" onpointerleave={() => (day = null)}>
      <i class="goal" style:bottom="{prefs.goal / top * 100}%"><span>goal {prefs.goal} min</span></i>
      {#each days as d, i (d.key)}<button class="day" aria-label="{d.text}: {d.min} minutes" onpointerenter={() => (day = i)} onfocus={() => (day = i)} onblur={() => (day = null)}><b style:height="{d.min / top * 100}%"></b></button>{/each}
    </div>
    <div class="row head small muted"><span>{days[0].text}</span><span>Today</span></div>
    <details><summary>As a table</summary><table><thead><tr><th>Day</th><th>Minutes</th><th>Notes</th></tr></thead><tbody>{#each days.filter(d => d.min || d.notes).reverse() as d (d.key)}<tr><td>{d.text}</td><td class="num">{d.min}</td><td class="num">{d.notes}</td></tr>{/each}</tbody></table></details></section></Detail>
  {:else if part === 'course'}<Detail title="Course" text="{done} of {LESSONS.length} lessons done."><section><ul class="weak">{#each COURSE as u (u.title)}{@const n = u.lessons.filter(l => lessonDone(l.id)).length}
    <li class="unit"><a href={href('learn', (u.lessons.find(l => !lessonDone(l.id)) ?? u.lessons[0]).id)}>{u.title}</a><span class="track"><i style:width="{n / u.lessons.length * 100}%"></i></span><span class="num small muted">{n} of {u.lessons.length}</span></li>{/each}</ul></section></Detail>
  {:else if part === 'songs'}<Detail title="Songs" text={songs.length ? 'Most recent first.' : 'No songs played yet.'}>
    {#if songs.length}<section><ul class="weak">{#each songs as [id, s] (id)}<li><a href={href('songs', id)}>{songTitle(id)}</a><span class="small muted num">{plural(s.plays, 'run')}{s.best ? `, best ${Math.round(s.best * 100)}% at ${Math.round(s.speed * 100)}% speed` : ''}</span><Stars n={s.stars} /></li>{/each}</ul></section>{:else}<div><a class="btn go" href={href('songs')}>Choose a song</a></div>{/if}</Detail>
  {:else}<Detail title="Reading"><section><h2>Sight reading: level {progress.sight.level}</h2><p class="small muted">{hs !== null && hist[hs] ? `${new Date(hist[hs].at).toLocaleDateString()}: level ${hist[hs].level}, ${Math.round(hist[hs].acc * 100)}% right` : SIGHT_LEVELS[progress.sight.level - 1]}</p>
      {#if hist.length > 1}
        <div class="line" role="img" aria-label="Level over your last {hist.length} pieces, from {hist[0].level} to {hist[hist.length - 1].level}" onpointerleave={() => (hs = null)}
          onpointermove={e => { const r = e.currentTarget.getBoundingClientRect(); hs = Math.max(0, Math.min(hist.length - 1, Math.round(((e.clientX - r.left) / r.width * 100 - 1) / 98 * (hist.length - 1)))); }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="0" x2="100" y1="96" y2="96" /><line x1="0" x2="100" y1="4" y2="4" /><polyline points={hist.map((h, i) => `${px(i)},${py(h.level)}`).join(' ')} /></svg>
          <span class="small muted" style="top:-2px">10</span><span class="small muted" style="bottom:4px">1</span>
          <em style:left="{px(hs ?? hist.length - 1)}%" style:top="{py(hist[hs ?? hist.length - 1].level)}%"></em>
        </div>
      {:else}<p>Read two pieces and your curve starts here.</p>{/if}<div><a class="btn" href={href('practice', 'sight')}>Read a piece</a></div></section>
    <section><h2>Notes to work on</h2>{#if weak.length}<ul class="weak">{#each weak as w (w.h + w.n)}<li><b>{w.n}</b><span class="small muted">{w.h === 'R' ? 'treble' : 'bass'} clef</span><span class="num">{Math.round(w.ok * 100)}%, {(w.ms / 1000).toFixed(1)} s</span></li>{/each}</ul>
      {:else}<p>No weak notes found so far.</p>{/if}<div><a class="btn" href={href('practice', 'reading')}>Practise single notes</a></div></section></Detail>{/if}
</Split>
<style>
  .head { justify-content: space-between; }
  .bars { position: relative; display: flex; align-items: stretch; height: 170px; border-bottom: 1px solid var(--line); }
  .day { all: unset; flex: 1; display: flex; align-items: end; padding-inline: 1px; box-sizing: border-box; } .day b { width: 100%; max-width: 24px; margin: 0 auto; background: var(--go); border-radius: 4px 4px 0 0; } .day:hover, .day:focus-visible { background: var(--soft); }
  .goal { position: absolute; inset-inline: 0; border-top: 1px dashed var(--muted); pointer-events: none; } .goal span { position: absolute; left: 0; bottom: 2px; background: var(--surface); padding-right: 4px; font-size: .85rem; font-style: normal; color: var(--muted); }
  table { border-collapse: collapse; margin-top: 8px; } td, th { text-align: left; padding: 3px 24px 3px 0; } summary { cursor: pointer; }
  .note { padding: 14px 12px; } .unit a { flex: 0 0 13em; } .track { flex: 1; height: 8px; border-radius: 4px; background: var(--soft); overflow: hidden; } .track i { display: block; height: 100%; background: var(--ok); }
  .line { position: relative; height: 130px; touch-action: pan-y; } .line svg { width: 100%; height: 100%; display: block; } .line line { stroke: var(--soft); vector-effect: non-scaling-stroke; } .line polyline { fill: none; stroke: var(--right-ink); stroke-width: 2px; vector-effect: non-scaling-stroke; }
  .line span { position: absolute; left: 0; line-height: 1; } .line em { position: absolute; width: 10px; height: 10px; margin: -5px; border-radius: 50%; background: var(--right-ink); box-shadow: 0 0 0 2px var(--surface); pointer-events: none; }
  .weak li { display: flex; align-items: center; gap: 12px; padding: 7px 0; flex-wrap: wrap; } .weak li + li { border-top: 1px solid var(--soft); } .weak li > :global(:last-child) { margin-left: auto; }
</style>
