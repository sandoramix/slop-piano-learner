<script lang="ts">
  // How hard a piece is: one, two or three filled bars, and the word.
  import { levelWord } from '../lib/store.svelte';
  let { n }: { n: number } = $props();
  const word = $derived(levelWord(n)), k = $derived({ Easy: 1, Medium: 2, Hard: 3 }[word]);
</script>
<span><i aria-hidden="true">{#each [1, 2, 3] as b (b)}<b class={{ full: b <= k! }} style:height="{3 + b * 3}px"></b>{/each}</i>{word}</span>
<style>span { display: inline-flex; align-items: center; gap: 7px; } i { display: inline-flex; align-items: flex-end; gap: 2px; } b { width: 4px; border-radius: 1.5px; background: var(--line); } .full { background: var(--left-ink); }</style>