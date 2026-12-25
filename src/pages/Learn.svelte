<script lang="ts">
  import { COURSE, LESSONS, lessonById, nextLesson } from '../lib/curriculum';
  import { href, route } from '../lib/router.svelte';
  import { lessonDone, progress } from '../lib/store.svelte';
  import { tell } from '../lib/names.svelte';
  import Lesson from '../ui/detail/Lesson.svelte';
  import Row from '../ui/Row.svelte';
  import Split from '../ui/Split.svelte';
  import Stars from '../ui/Stars.svelte';
  const next = $derived(nextLesson(lessonDone)), id = $derived(lessonById(route.arg) ? route.arg : (next ?? LESSONS[0]).id), done = $derived(LESSONS.filter(l => lessonDone(l.id)).length);
  let n = 0; const no = new Map(LESSONS.map(l => [l.id, ++n]));
</script>
<Split title="Course" sub="{done} of {LESSONS.length} lessons done" page="learn" open={!!route.arg}>
  {#snippet list()}{#each COURSE as u (u.title)}
    <h2 class="group">{u.title}</h2>
    {#each u.lessons as l (l.id)}<Row href={href('learn', l.id)} title={tell(l.title)} sub={tell(l.goal)} current={l.id === id}>
      {#snippet lead()}{no.get(l.id)}{/snippet}
      {#snippet end()}{#if lessonDone(l.id)}<Stars n={progress.lessons[l.id].stars} size={14} />{:else if l === next}Next{:else}{l.min} min{/if}{/snippet}</Row>{/each}
  {/each}{/snippet}
  <Lesson {id} />
</Split>