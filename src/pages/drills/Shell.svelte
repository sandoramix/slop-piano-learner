<script lang="ts">
  import type { Snippet } from 'svelte';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import { keepAwake } from '../../lib/device.svelte';
  import { leave } from '../../lib/router.svelte';
  import InputButton from '../../ui/InputButton.svelte';
  let { id, title, right = 0, total = 0, children, keys }: { id: string; title: string; right?: number; total?: number; children: Snippet; keys?: Snippet } = $props();
  $effect(() => { keepAwake(true); return () => keepAwake(false); });
</script>
<div class="drill">
  <header><button class="icon plain" aria-label="Back" onclick={() => leave('practice', id)}><ArrowLeft size={22} /></button><b>{title}</b>
    {#if total}<span class="num muted">{right} of {total} right</span>{/if}<InputButton /></header>
  <div class="mid">{@render children()}</div>
  {#if keys}<div class="keys">{@render keys()}</div>{/if}
</div>
<style>
  .drill { height: 100dvh; display: flex; flex-direction: column; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  header { display: flex; align-items: center; gap: 12px; padding: 8px 12px 8px 8px; border-bottom: 1px solid var(--line); } header b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mid { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; justify-content: safe center; align-items: center; gap: 18px; padding: 10px var(--pad); text-align: center; }
  .keys { flex: none; }
  @media (max-height: 480px) { header { padding-block: 3px; } .mid { gap: 6px; padding-block: 4px; } .mid :global(.name) { font-size: 2.1rem; } }
</style>
