<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import { COURSE, LESSONS, lessonById, nextLesson } from '#lib/curriculum.ts';
  import { page } from '$app/state';
  import { href } from '#lib/nav.ts';
  import { lessonDone, progress } from '#lib/store.svelte.ts';
  import { tell } from '#lib/names.svelte.ts';
  import Lesson from '#ui/detail/Lesson.svelte';
  import Row from '#ui/Row.svelte';
  import Split from '#ui/Split.svelte';
  import Stars from '#ui/Stars.svelte';
  const arg = $derived(page.params.id ?? '');
  const next = $derived(nextLesson(lessonDone)), id = $derived(lessonById(arg) ? arg : (next ?? LESSONS[0]).id), done = $derived(LESSONS.filter(l => lessonDone(l.id)).length);
  let n = 0; const no = new Map(LESSONS.map(l => [l.id, ++n]));
</script>
<Split title="Course" sub="{done} of {LESSONS.length} lessons done" page="learn" open={!!arg}>
  {#snippet list()}{#each COURSE as u (u.title)}
    {@const k = u.lessons.filter(l => lessonDone(l.id)).length}<h2 class="group unit"><span>{u.title}</span><i><b style:width="{k / u.lessons.length * 100}%"></b></i><span class="num">{k}/{u.lessons.length}</span></h2>
    {#each u.lessons as l (l.id)}<Row href={href('learn', l.id)} title={tell(l.title)} sub={tell(l.goal)} current={l.id === id} done={lessonDone(l.id)}>
      {#snippet lead()}{#if lessonDone(l.id) && l.id !== id}<Check size={16} strokeWidth={3} aria-label="Done" />{:else}{no.get(l.id)}{/if}{/snippet}
      {#snippet end()}{#if lessonDone(l.id)}<Stars n={progress.lessons[l.id].stars} size={14} />{:else if l === next}<b class="next">Next</b>{:else}{l.min} min{/if}{/snippet}</Row>{/each}
  {/each}{/snippet}
  <Lesson {id} />
</Split>
<style>.unit { display: flex; align-items: center; gap: 10px; } i { flex: 1; height: 4px; border-radius: 2px; background: var(--soft); overflow: hidden; } i b { display: block; height: 100%; background: linear-gradient(90deg, var(--glow), var(--go)); } .next { color: var(--right-ink); font-weight: 650; }</style>
