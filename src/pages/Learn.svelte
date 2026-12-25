<script lang="ts">
  import { COURSE, nextLesson, LESSONS } from '../lib/curriculum';
  import { href } from '../lib/router.svelte';
  import { lessonDone, progress } from '../lib/store.svelte';
  import { tell } from '../lib/names.svelte';
  import Stars from '../ui/Stars.svelte';
  const next = $derived(nextLesson(lessonDone)), done = $derived(LESSONS.filter(l => lessonDone(l.id)).length);
</script>
<div class="page">
  <div class="stack"><h1>Learn</h1><p class="muted">{done ? `${done} of ${LESSONS.length} lessons done.` : `${LESSONS.length} short lessons, from the first note to your own music.`} Go in order, or open any lesson you need.</p></div>
  {#each COURSE as u, i (u.title)}
    <section>
      <div><h2>{i + 1}. {u.title}</h2><p class="muted small">{tell(u.about)}</p></div>
      <ul class="panel">
        {#each u.lessons as l (l.id)}
          <li><a href={href('lesson', l.id)}>
            <span class="tx"><b>{tell(l.title)}</b><span class="small muted">{tell(l.goal)}</span></span>
            {#if lessonDone(l.id)}<Stars n={progress.lessons[l.id].stars} />{:else if l === next}<span class="btn go">Start</span>{:else}<span class="small muted num">{l.min} min</span>{/if}
          </a></li>
        {/each}
      </ul>
    </section>
  {/each}
</div>
<style>
  section { display: grid; grid-template-columns: minmax(200px, 1fr) 2fr; gap: 12px 32px; align-items: start; }
  .panel { padding-block: 4px; } li + li { border-top: 1px solid var(--soft); }
  a { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 0; text-decoration: none; min-height: 66px; } a:hover b { text-decoration: underline; text-underline-offset: 3px; }
  .tx { display: grid; line-height: 1.35; }
  @media (max-width: 720px) { section { grid-template-columns: 1fr; } }
</style>
