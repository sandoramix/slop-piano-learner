<script lang="ts">
  // What two hands cannot play as written, and where.
  import { barList, doubtful, LIMIT_TEXT, type Limit } from '../lib/playable';
  import type { Score } from '../lib/score';
  let { score, limits }: { score: Score; limits: Limit[] } = $props();
</script>
{#if limits.length}<section><h2>Not possible as written</h2>
  {#if doubtful(score, limits)}<p class="small">There is a lot of this here. The file may be meant for two players, or have mistakes in it.</p>{/if}
  <ul>{#each limits as l (l.kind + l.hand)}<li><b>{barList(l.bars)}, {l.kind === 'tangled' ? 'both hands' : l.hand === 'R' ? 'right hand' : 'left hand'}</b><span class="small muted">{LIMIT_TEXT[l.kind]}</span></li>{/each}</ul></section>{/if}
<style>ul { padding: 0; margin: 0; list-style: none; } li { display: grid; gap: 2px; padding: 9px 0; border-top: 1px solid var(--line); } b { font-weight: 600; }</style>