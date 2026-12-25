<script lang="ts">
  // Falling notes for a job well done. Decoration only: hidden with "Less motion".
  import { prefs } from '../lib/store.svelte';
  const bits = Array.from({ length: 34 }, (_, i) => ({ x: Math.random() * 100, d: Math.random() * 0.9, h: 18 + Math.random() * 46, t: 1.6 + Math.random() * 1.3, c: ['var(--right)', 'var(--left)', 'var(--glow)', 'var(--sel)'][i % 4] }));
</script>
{#if !prefs.calm}<div aria-hidden="true">{#each bits as b, i (i)}<i style:left="{b.x}%" style:height="{b.h}px" style:background={b.c} style:animation-delay="{b.d}s" style:animation-duration="{b.t}s"></i>{/each}</div>{/if}
<style>
  div { position: fixed; inset: 0; overflow: hidden; pointer-events: none; z-index: 4; }
  i { position: absolute; top: -80px; width: 13px; border-radius: 5px; box-shadow: 0 0 18px var(--glow); animation: fall linear both; }
  @keyframes fall { 80% { opacity: 1; } to { transform: translateY(112vh); opacity: 0; } }
</style>
