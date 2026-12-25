<script lang="ts">
  // Around every page: sound and note input, the quick menu, dropped files, the practice clock.
  import '@fontsource-variable/onest';
  import '../app.css';
  import type { Snippet } from 'svelte';
  import { registerSW } from 'virtual:pwa-register';
  import { beforeNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { initDevice } from '#lib/device.svelte.ts';
  import { initTyping, input } from '#lib/input.svelte.ts';
  import { listen } from '#lib/listen.svelte.ts';
  import { metaFor } from '#lib/meta.ts';
  import { go } from '#lib/nav.ts';
  import { songTitle } from '#lib/names.svelte.ts';
  import { player } from '#lib/player.svelte.ts';
  import { addPractice, importFiles, loadSongIndex, songAt } from '#lib/store.svelte.ts';
  import { checkForUpdate, inAndroidApp, installUpdate, update } from '#lib/updater.svelte.ts';
  import Quick from '#ui/Quick.svelte';
  let { children }: { children: Snippet } = $props();

  initDevice(); initTyping(); void input.init(); void loadSongIndex();
  if (inAndroidApp()) setTimeout(checkForUpdate, 3000); else registerSW({ immediate: true });
  // caches left behind by the first version of the app
  if ('caches' in window) void caches.keys().then(ks => ks.filter(k => /^piano-practice-v\d+$/.test(k)).forEach(k => caches.delete(k)));
  beforeNavigate(({ from, to }) => { if (from?.route.id !== to?.route.id) listen.stop(); });

  $effect(() => {
    const id = /^\/(songs|play)\/./.test(page.url.pathname) ? songAt(page.params.id ?? '') : undefined;
    document.title = metaFor(page.url.pathname, id ? { title: songTitle(id) } : undefined).title;
  });

  // practice time: only while something is being played
  $effect(() => {
    let sec = 0;
    const id = setInterval(() => {
      const busy = (player.running && player.mode !== 'demo') || performance.now() - input.lastPlayed < 12000;
      if (busy && input.lastPlayed) sec++;
      if (sec >= 5 || (!busy && sec)) { addPractice(sec, input.presses); sec = 0; input.presses = 0; }
    }, 1000);
    return () => clearInterval(id);
  });

  let over = $state(0), dropError = $state('');
  async function drop(e: DragEvent) {
    e.preventDefault(); over = 0; const files = [...e.dataTransfer?.files ?? []]; if (!files.length) return;
    const r = await importFiles(files); dropError = r.error;
    if (r.ids.length === 1) go('play', r.ids[0]); else if (r.ids.length) go('songs');
  }
</script>

<svelte:window ondragenter={e => { e.preventDefault(); over++; }} ondragleave={() => (over = Math.max(0, over - 1))} ondragover={e => e.preventDefault()} ondrop={drop} />

{@render children()}

<Quick />
{#if over}<div class="drop">Drop MusicXML or MIDI files to add them</div>{/if}
{#if dropError}<div class="toast" role="alert"><span>{dropError}</span><button onclick={() => (dropError = '')}>Close</button></div>{/if}
{#if update.tag && !update.hidden}
  <div class="toast"><span>{update.message || (update.ready ? `Version ${update.tag} is ready to install.` : `Version ${update.tag} is available.`)}</span>
    <button class="go" disabled={update.busy} onclick={installUpdate}>{update.ready ? 'Install' : 'Update'}</button><button onclick={() => (update.hidden = true)}>Later</button></div>
{/if}

<style>
  .drop { position: fixed; inset: 12px; border: 3px dashed var(--ink); border-radius: 12px; background: color-mix(in srgb, var(--bg) 90%, transparent); display: grid; place-items: center; font-size: 1.4rem; font-weight: 650; z-index: 99; pointer-events: none; text-align: center; padding: 20px; }
  .toast { position: fixed; left: 50%; translate: -50% 0; bottom: calc(18px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 10px; background: var(--raise); border: 1px solid var(--edge); padding: 10px 12px 10px 18px; border-radius: 12px; box-shadow: var(--shadow); z-index: 60; max-width: calc(100vw - 24px); }
</style>
