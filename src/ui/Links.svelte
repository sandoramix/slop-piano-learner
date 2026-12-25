<script lang="ts">
  // "Goes with": the lessons, exercises and songs that belong to what is open.
  import { COURSE } from '../lib/curriculum';
  import { drillById } from '../lib/catalog';
  import { songTitle, tell } from '../lib/names.svelte';
  import { href } from '../lib/router.svelte';
  import { lessonDone, progress } from '../lib/store.svelte';
  import Row from './Row.svelte';
  import Stars from './Stars.svelte';
  let { units = [], drills = [], songs = [] }: { units?: number[]; drills?: string[]; songs?: string[] } = $props();
  const first = (u: number) => COURSE[u].lessons.find(l => !lessonDone(l.id)) ?? COURSE[u].lessons[0];
</script>
<div class="cols">
  {#if units.length}<section><h2>Taught in</h2><div>{#each units as u (u)}<Row href={href('learn', first(u).id)} title={COURSE[u].title} sub="{COURSE[u].lessons.filter(l => lessonDone(l.id)).length} of {COURSE[u].lessons.length} lessons done, next: {tell(first(u).title)}" />{/each}</div></section>{/if}
  {#if drills.length}<section><h2>Train it</h2><div>{#each drills as d (d)}<Row href={href('practice', d)} title={drillById(d)!.title} sub={drillById(d)!.about} />{/each}</div></section>{/if}
  {#if songs.length}<section><h2>Use it in a song</h2><div>{#each songs as s (s)}<Row href={href('songs', s)} title={songTitle(s)}>{#snippet end()}{#if progress.songs[s]?.stars}<Stars n={progress.songs[s].stars} size={15} />{/if}{/snippet}</Row>{/each}</div></section>{/if}
</div>
<style>.cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 24px 32px; } section { display: grid; gap: 4px; align-content: start; border-top: 1px solid var(--line); padding-top: 16px; } section > div { margin-inline: -12px; }</style>