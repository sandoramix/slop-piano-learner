<script lang="ts">
  import Mic from '@lucide/svelte/icons/mic';
  import Piano from '@lucide/svelte/icons/piano';
  import Plug from '@lucide/svelte/icons/plug';
  import { input } from '../lib/input.svelte';
  import { sayNote } from '../lib/names.svelte';
  import Dialog from './Dialog.svelte';
  import InputPanel from './InputPanel.svelte';
  let open = $state(false);
  const heard = $derived(input.heard.slice(0, 4).map(sayNote).join(' '));
</script>
<button class={{ on: input.listening }} onclick={() => (open = true)} title="Microphone and keyboard">
  {#if input.midi.length}<Piano size={20} />{:else if input.mic === 'on'}<Mic size={20} />{:else}<Plug size={20} />{/if}
  <span class="t num">{input.listening ? heard || 'Listening' : 'Connect piano'}</span>
</button>
<Dialog bind:open title="Connect your piano"><InputPanel /></Dialog>
<style>.t { min-width: 5.2em; text-align: left; overflow: hidden; text-overflow: ellipsis; max-width: 9em; } @media (max-width: 480px) { .t { display: none; } button { width: 42px; padding: 0; } }</style>
