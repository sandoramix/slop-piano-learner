<script lang="ts">
  // Round play button. The ring around it fills as the piece goes on.
  import Pause from '@lucide/svelte/icons/pause';
  import Play from '@lucide/svelte/icons/play';
  import { listen } from '../lib/listen.svelte';
  let { id, label, size = 38, onclick }: { id: string; label: string; size?: number; onclick: () => void } = $props();
  const mine = $derived(listen.key === id), on = $derived(mine && (listen.on || listen.loading));
</script>
<button class={{ on, wait: mine && listen.loading }} style:--s="{size}px" style:--p="{listen.share(id) * 100}%" aria-label={on ? `Pause ${label}` : `Play ${label}`} {onclick}>
  <span>{#if on}<Pause size={size * 0.42} fill="currentColor" strokeWidth={0} />{:else}<Play size={size * 0.42} fill="currentColor" strokeWidth={0} style="translate: 6% 0" />{/if}</span>
</button>
<style>
  button { width: var(--s); height: var(--s); min-height: 0; padding: 2.5px; flex: none; border: 0; border-radius: 50%; background: conic-gradient(var(--go) var(--p), var(--line) 0); }
  span { width: 100%; height: 100%; display: grid; place-items: center; border-radius: 50%; background: var(--soft); color: var(--ink); }
  button:hover span { background: var(--sel); color: var(--on-sel); } .on span, .on:hover span { background: var(--sel); color: var(--right); } .on { box-shadow: 0 0 18px rgb(150 80 255 / .55); }
  .wait { opacity: .6; }
  @media (prefers-reduced-motion: no-preference) { span { transition: background-color .14s, color .14s; } }
</style>