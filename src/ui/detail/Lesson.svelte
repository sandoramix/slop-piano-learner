<script lang="ts">
  import Play from '@lucide/svelte/icons/play';
  import Check from '@lucide/svelte/icons/check';
  import { COURSE, lessonById } from '../../lib/curriculum';
  import { UNIT_LINKS } from '../../lib/catalog';
  import { fingerAll } from '../../lib/fingering';
  import { tell } from '../../lib/names.svelte';
  import { href } from '../../lib/router.svelte';
  import { music } from '../../lib/score';
  import { progress } from '../../lib/store.svelte';
  import Detail from '../Detail.svelte';
  import Keyboard, { fromText } from '../Keyboard.svelte';
  import Links from '../Links.svelte';
  import Preview from '../Preview.svelte';
  import Stars from '../Stars.svelte';
  let { id }: { id: string } = $props();
  const l = $derived(lessonById(id)!), u = $derived(COURSE.findIndex(x => x.lessons.includes(l))), log = $derived(progress.lessons[id]);
  const score = $derived.by(() => { const s = l.steps.find(x => x.k === 'play') ?? l.steps.find(x => 'music' in x && x.music); if (!s || !('music' in s) || !s.music) return null; const sc = music(s.music); fingerAll(sc); return sc; });
  const keys = $derived.by(() => { const s = l.steps.find(x => x.k === 'say' && x.keys); return s?.k === 'say' && s.keys ? fromText(s.keys) : null; });
  const KIND = { say: 'Read', find: 'Find', play: 'Play', quiz: 'Answer' };
</script>
<Detail kicker="Unit {u + 1}: {COURSE[u].title}" title={tell(l.title)} text="{tell(l.goal)}. About {l.min} minutes.">
  {#snippet piano()}{#key id}{#if score}<Preview {score} />{:else if keys}<Keyboard marks={keys.marks} hands={keys.hands} lo={keys.lo} hi={keys.hi} labels="all" />{/if}{/key}{/snippet}
  {#snippet actions()}<a class="btn go big" href={href('lesson', id)}><Play size={18} fill="currentColor" /> {log ? 'Repeat lesson' : 'Start lesson'}</a>{#if log}<span class="row"><Stars n={log.stars} /><span class="small muted">{log.due <= Date.now() ? 'Due for review' : `Review ${new Date(log.due).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}</span></span>{/if}{/snippet}
  <section><h2>In this lesson</h2>
    <ol>{#each l.steps as s, i (i)}<li><span class="small muted">{KIND[s.k]}</span><span>{tell(s.k === 'quiz' ? s.q : s.h)}</span>{#if log}<Check size={16} color="var(--ok)" aria-hidden="true" />{/if}</li>{/each}</ol></section>
  <Links drills={UNIT_LINKS[u].drills} songs={UNIT_LINKS[u].songs} />
</Detail>
<style>li { display: flex; align-items: baseline; gap: 14px; padding: 9px 0; border-top: 1px solid var(--line); } li .small { width: 4em; flex: none; } li > :nth-child(2) { flex: 1; } li :global(svg) { align-self: center; }</style>