<script lang="ts">
  // Delete what this browser has saved. Two questions before anything happens, with a backup offered in between.
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import { minutesOn, progress, resetSaves, songs, type Wipe } from '../lib/store.svelte';
  import { plural } from '../lib/util';
  import Dialog from './Dialog.svelte';
  let { onsave }: { onsave: () => void } = $props();
  let what = $state<Wipe>({ progress: true, songs: false, prefs: false }), step = $state(0), saved = $state(false), done = $state('');
  let open = $state(false);
  const minutes = $derived(Object.keys(progress.days).reduce((a, k) => a + minutesOn(k), 0)), lessons = $derived(Object.keys(progress.lessons).length), played = $derived(Object.keys(progress.songs).length), mine = $derived(Object.keys(songs.mine).length);
  const parts = $derived([
    ['progress', 'Progress', `${plural(lessons, 'lesson')}, results for ${plural(played, 'song')}, ${plural(minutes, 'minute')} of practice`],
    ['songs', 'My songs', mine ? `${plural(mine, 'song')} you added` : 'You have not added any'],
    ['prefs', 'Settings', 'Theme, note names, sound and view go back to normal'],
  ] as [keyof Wipe, string, string][]);
  const chosen = $derived(parts.filter(([k]) => what[k]));
  function ask() { step = 1; saved = false; done = ''; open = true; }
  function wipe() { resetSaves(what); open = false; done = `Deleted: ${chosen.map(c => c[1].toLowerCase()).join(', ')}.`; }
</script>
<section class="panel">
  <h2>Reset</h2>
  <p class="small muted">Choose what to delete from this browser. You will be asked twice.</p>
  {#each parts as [k, name, info] (k)}<label class="field"><span>{name}<br><span class="small muted">{info}</span></span><input type="checkbox" bind:checked={what[k]}></label>{/each}
  <div class="row"><button class="danger" disabled={!chosen.length} onclick={ask}>Delete my saves</button><span class="small" role="status">{done}</span></div>
</section>
<Dialog bind:open title={step === 1 ? 'Delete these saves?' : 'Last check: delete for good?'}>
  {#if step === 1}
    <ul>{#each chosen as [k, name, info] (k)}<li><b>{name}</b><span class="small muted">{info}</span></li>{/each}</ul>
    <p>Save a backup first if you may want them back.</p>
    <div class="row"><button onclick={() => { onsave(); saved = true; }}>{saved ? 'Backup saved' : 'Save backup'}</button><button class="danger" onclick={() => (step = 2)}>Continue</button><button class="plain" onclick={() => (open = false)}>Cancel</button></div>
  {:else}
    <p class="warn"><TriangleAlert size={22} /> <span>{chosen.map(c => c[1]).join(', ')} will be gone from this browser. This cannot be undone{saved ? ', except by restoring your backup' : ''}.</span></p>
    <div class="row"><button class="danger go" onclick={wipe}>Yes, delete</button><button onclick={() => (open = false)}>Keep my saves</button></div>
  {/if}
</Dialog>
<style>section { border-top: 1px solid var(--line); padding-top: 22px; margin-top: 10px; } li { display: grid; padding: 8px 0; border-top: 1px solid var(--line); } .warn { display: flex; gap: 12px; } .warn :global(svg) { flex: none; color: var(--bad); }</style>