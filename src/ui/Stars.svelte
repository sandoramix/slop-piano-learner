<script lang="ts">
  import Star from '@lucide/svelte/icons/star';
  let { n, size = 18 }: { n: number; size?: number } = $props();
</script>
<span role="img" aria-label="{n} of 3 stars">{#each [1, 2, 3] as i (i)}<Star {size} fill={i <= n ? 'var(--mark)' : 'none'} color={i <= n ? 'var(--mark)' : 'var(--line)'} />{/each}</span>
<style>span { display: inline-flex; gap: 1px; vertical-align: middle; }</style>
