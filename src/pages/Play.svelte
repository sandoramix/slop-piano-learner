<script lang="ts">
  import PlayerView from '../ui/PlayerView.svelte';
  import { songTitle } from '../lib/names.svelte';
  import { player } from '../lib/player.svelte';
  import { href, leave } from '../lib/router.svelte';
  import { markDone, openSong, recordRun } from '../lib/store.svelte';
  let { id }: { id: string } = $props();
  let state = $state<'loading' | 'ready' | string>('loading');
  $effect(() => {
    const want = id; let gone = false; state = 'loading';
    openSong(want).then(sc => { if (gone) return; player.load(sc, want); player.setMode('wait'); state = 'ready'; document.title = songTitle(want) + ' · Piano Practice'; }, e => { if (!gone) state = e.message; });
    return () => { gone = true; player.unload(); document.title = 'Piano Practice'; };
  });
</script>
{#if state === 'ready'}
  <PlayerView title={songTitle(id)} onback={() => leave('songs', id)} onresult={r => { if (r.mode === 'demo') return; recordRun(id, { ...r, timed: r.mode === 'along' }); markDone('song'); }} />
{:else}
  <div class="page">{#if state === 'loading'}<p class="muted">Loading…</p>{:else}<h1>This song did not open</h1><p>{state}</p><p><a class="btn" href={href('songs')}>Back to songs</a></p>{/if}</div>
{/if}
