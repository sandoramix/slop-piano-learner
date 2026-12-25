<script lang="ts">
  import Play from '@lucide/svelte/icons/play';
  import Trash from '@lucide/svelte/icons/trash-2';
  import { unitsWith } from '../../lib/catalog';
  import { describeMove, planHand, type Move } from '../../lib/hands';
  import { sayNote, songTitle } from '../../lib/names.svelte';
  import { href } from '../../lib/nav';
  import { limitsOf } from '../../lib/playable';
  import { barAt, type Score } from '../../lib/score';
  import { levelOf, levelWord, openSong, progress, songInfo } from '../../lib/store.svelte';
  import { fmtTime, plural } from '../../lib/util';
  import Detail from '../Detail.svelte';
  import Limits from '../Limits.svelte';
  import Links from '../Links.svelte';
  import Preview from '../Preview.svelte';
  import Stars from '../Stars.svelte';
  let { id, onremove }: { id: string; onremove?: () => void } = $props();
  let score = $state.raw<Score | null>(null), error = $state('');
  const info = $derived(songInfo(id)), log = $derived(progress.songs[id]), units = $derived(unitsWith('songs', id));
  $effect(() => { const want = id; let gone = false; score = null; error = ''; openSong(want).then(s => { if (!gone) score = s; }, e => { if (!gone) error = e.message; }); return () => { gone = true; }; });
  const plans = $derived(score && { L: planHand(score, 'L'), R: planHand(score, 'R') });
  // each different movement once, hardest first
  const moves = $derived.by(() => {
    const seen = new Map<string, Move>(); if (!plans) return [];
    for (const h of ['R', 'L'] as const) for (const m of plans[h].moves) { const k = h + m.from.midi + m.from.f + m.to.midi + m.to.f, o = seen.get(k); if (!o || m.hard > o.hard) seen.set(k, m); }
    return [...seen.values()].sort((a, b) => b.hard - a.hard);
  });
  const facts = $derived(info ? [levelWord(levelOf(info)), fmtTime(info.sec), plural(info.notes, 'note')].join(', ') : '');
</script>
<Detail kicker={info?.credit} title={songTitle(id)} text={facts}>
  {#snippet piano()}{#if score}{#key score}<Preview {score} {id} />{/key}{:else}<div class="wait">{error || 'Loading…'}</div>{/if}{/snippet}
  {#snippet actions()}<a class="btn go big" href={href('play', id)}><Play size={18} fill="currentColor" /> Practise this song</a>{#if log?.plays}<span class="row"><Stars n={log.stars} /><span class="small muted">{plural(log.plays, 'run')}{log.best ? `, best ${Math.round(log.best * 100)}%` : ''}</span></span>{/if}
    {#if onremove}<button class="plain" onclick={onremove}><Trash size={18} /> Remove</button>{/if}{/snippet}
  {#if score}<section><h2>Hand moves to learn</h2>
    {#if moves.length}<ul>{#each moves.slice(0, 5) as m, i (i)}<li><span class="dot {m.hand}"></span><span>{describeMove(m)}</span><span class="small muted">{m.hand === 'R' ? 'Right' : 'Left'} hand, bar {barAt(score, m.t) + 1}: {sayNote(m.from.midi)} with {m.from.f}, then {sayNote(m.to.midi)} with {m.to.f}</span></li>{/each}</ul>
      {#if moves.length > 5}<p class="small muted">And {moves.length - 5} more. Open Moves while practising to loop any of them.</p>{/if}
    {:else}<p class="muted">Both hands stay in one place. A good piece to start with.</p>{/if}</section>{/if}
  {#if score && plans}<Limits {score} limits={limitsOf(score, plans)} />{/if}
  {#if units.length}<Links {units} />{/if}
  {#if info?.url}<p class="small muted">Score: {info.by}. {info.license}. <a href={info.url} target="_blank" rel="noopener">Source</a></p>{/if}
</Detail>
<style>.wait { height: 260px; display: grid; place-items: center; color: var(--muted); padding: 20px; } li { display: grid; grid-template-columns: auto 12em 1fr; gap: 12px; align-items: center; padding: 9px 0; border-top: 1px solid var(--line); } @media (max-width: 560px) { li { grid-template-columns: auto 1fr; } li .small { grid-column: 2; margin-top: -8px; } }</style>