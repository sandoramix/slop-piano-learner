<script lang="ts">
  import type { Snippet } from 'svelte';
  import X from '@lucide/svelte/icons/x';
  let { open = $bindable(false), title, children, side = false }: { open?: boolean; title: string; children: Snippet; side?: boolean } = $props();
  let el: HTMLDialogElement;
  $effect(() => { if (open && !el.open) el.showModal(); else if (!open && el.open) el.close(); });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={el} class={{ side }} aria-label={title} onclose={() => (open = false)} onclick={e => { if (e.target === el) open = false; }}>
  <div class="box">
    <header><h2>{title}</h2><button class="icon plain" aria-label="Close" onclick={() => (open = false)}><X size={22} /></button></header>
    <div class="body">{#if open}{@render children()}{/if}</div>
  </div>
</dialog>

<style>
  dialog { border: 1px solid var(--edge); padding: 0; background: var(--raise); color: var(--ink); border-radius: 12px; width: min(560px, calc(100vw - 24px)); max-height: min(86dvh, 820px); box-shadow: var(--shadow); overflow: hidden; }
  dialog[open] { display: flex; }
  dialog::backdrop { background: rgb(3 4 10 / .72); }
  .box { display: flex; flex-direction: column; width: 100%; min-height: 0; }
  header { display: flex; align-items: center; justify-content: space-between; padding: 10px 10px 10px 20px; border-bottom: 1px solid var(--line); }
  .body { overflow-y: auto; padding: 18px 20px 22px; overscroll-behavior: contain; display: grid; gap: 16px; align-content: start; }
  .side { margin: 0 0 0 auto; height: 100dvh; max-height: 100dvh; border-radius: 0; border-block: 0; border-right: 0; width: min(420px, 100vw); }
  @media (max-width: 600px) { .side { margin: auto 0 0; height: auto; max-height: 82dvh; width: 100vw; max-width: 100vw; border-radius: 16px 16px 0 0; } }
</style>
