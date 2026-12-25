<script lang="ts">
  // The frame every tab shares: a list on the left, the chosen item on the right. Phones show one at a time.
  import type { Snippet } from 'svelte';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import Settings from '@lucide/svelte/icons/settings';
  import { href, route } from '../lib/router.svelte';
  import InputButton from './InputButton.svelte';
  interface Props { title: string; sub?: string; page: string; open: boolean; tools?: Snippet; list: Snippet; children: Snippet }
  let { title, sub = '', page, open, tools, list, children }: Props = $props();
  let side: HTMLElement, pane: HTMLElement, listAt = 0, was = false;
  // something else was opened: show it from its top. On a phone, coming back finds the list where it was.
  $effect.pre(() => { if (open && !was) listAt = scrollY; });
  $effect(() => { void route.arg; pane.scrollTop = 0; if (open || !was) { side.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' }); if (open) scrollTo(0, 0); } else scrollTo(0, listAt); was = open; });
</script>
<div class={['split', { open }]}>
  <section class="list" bind:this={side} aria-label={title}>
    <header>
      <div class="top"><h1>{title}</h1><span class="phone"><InputButton /><a class="btn icon plain" href={href('settings')} aria-label="Settings"><Settings size={20} /></a></span></div>
      {#if sub}<p class="muted small">{sub}</p>{/if}
      {@render tools?.()}
    </header>
    {@render list()}
  </section>
  <div class="detail" bind:this={pane}>
    <a class="back btn plain" href={href(page)}><ArrowLeft size={20} /> {title}</a>
    {@render children()}
  </div>
</div>
<style>
  .split { display: grid; grid-template-columns: minmax(300px, 360px) minmax(0, 1fr); height: 100dvh; }
  .list { overflow-y: auto; border-right: 1px solid var(--line); padding: 0 12px 24px; scrollbar-width: thin; }
  header { position: sticky; top: 0; z-index: 3; background: var(--bg); padding: 22px 12px 12px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; } header :global(.seg) { justify-self: start; } h1 { font-size: 1.5rem; }
  .top { display: flex; align-items: center; justify-content: space-between; min-height: 40px; } .phone { display: none; }
  .detail { overflow-y: auto; background: color-mix(in srgb, var(--surface) 62%, transparent); scrollbar-width: thin; } .back { display: none; }
  @media (max-width: 1000px) { .split { grid-template-columns: 280px minmax(0, 1fr); } header :global(.seg button) { padding-inline: 8px; } }
  @media (max-height: 480px) { header { padding-top: 10px; } }
  @media (max-width: 640px), (max-width: 860px) and (min-height: 481px) {
    .split { display: block; height: auto; } .list { border: 0; overflow: visible; padding: 0 6px 12px; } .detail { display: none; min-height: 100dvh; padding-bottom: 80px; }
    header { padding: calc(10px + env(safe-area-inset-top)) 10px 10px; } .phone { display: flex; gap: 4px; }
    .open .list { display: none; } .open .detail { display: block; } .back { display: flex; justify-content: flex-start; padding: calc(8px + env(safe-area-inset-top)) 14px 8px; }
  }
</style>