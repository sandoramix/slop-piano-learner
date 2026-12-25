<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import Dialog from '#ui/Dialog.svelte';
  import Seg from '#ui/Seg.svelte';
  import Song from '#ui/detail/Song.svelte';
  import Split from '#ui/Split.svelte';
  import SiteSongs from '#ui/SiteSongs.svelte';
  import { inAndroidApp } from '#lib/updater.svelte.ts';
  import SongRow from '#ui/SongRow.svelte';
  import { say, songTitle } from '#lib/names.svelte.ts';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { go, href } from '#lib/nav.ts';
  import { addMelody, allSongs, importFile, levelOf, levelWord, removeSong, songInfo, songs, type SongInfo } from '#lib/store.svelte.ts';
  import { plural } from '#lib/util.ts';
  const arg = $derived(page.params.id ?? '');

  let q = $state(''), level = $state('All'), add = $state(false), error = $state(''), melody = $state(''), name = $state('');
  let file: HTMLInputElement, removing = $state<SongInfo | null>(null);
  const shown = $derived(allSongs().filter(s => {
    const hay = (s.title + ' ' + songTitle(s.id) + ' ' + (s.credit ?? '')).toLowerCase();
    return q.toLowerCase().split(/\s+/).every(w => hay.includes(w)) && (level === 'All' || levelWord(levelOf(s)) === level);
  }));
  const groups = $derived((['mine', 'slavic', 'classics', 'famous', 'bundled'] as const).map(g => ({ g, name: { mine: 'Yours', slavic: 'Ukrainian and Slavic', classics: 'From the course', famous: 'Famous pieces', bundled: 'More songs' }[g], list: shown.filter(s => s.group === g).sort((a, b) => (g === 'mine' ? 0 : levelOf(a) - levelOf(b))) })).filter(x => x.list.length));
  const id = $derived(songInfo(arg) ? arg : groups[0]?.list[0].id ?? 'b:Ode to Joy');
  // next to the list, the song that plays also opens, so its hands can be watched. On a phone the list stays.
  const single = matchMedia('(max-width: 640px), (max-width: 860px) and (min-height: 481px)');
  const show = (id: string) => { if (!single.matches) void goto(href('songs', id), { replace: true, reset: false }); };
  async function open(f?: File) {
    if (!f) return; error = '';
    try { go('play', await importFile(f)); } catch (e: any) { error = `“${f.name}” could not be imported. ${e.message}`; add = true; }
  }
  function type() { try { go('play', addMelody(name.trim(), melody)); } catch (e: any) { error = e.message; } }
</script>

<Split title="Songs" page="songs" open={!!arg}>
  {#snippet tools()}
    <div class="find"><input type="search" placeholder="Title or composer" bind:value={q} aria-label="Search songs"><button onclick={() => { error = ''; add = true; }}><Plus size={18} /> Add</button></div>
    <Seg label="Difficulty" value={level} options={[['All', 'All'], ['Easy', 'Easy'], ['Medium', 'Medium'], ['Hard', 'Hard']] as const} onpick={v => (level = v)} />
    {#if songs.error}<p class="err small">{songs.error}</p>{/if}
  {/snippet}
  {#snippet list()}
    {#each groups as { g, name: title, list } (g)}
      <h2 class="group">{title}</h2>
      {#each list as s (s.id)}<SongRow {s} current={s.id === id} onplay={() => show(s.id)} />{/each}
    {:else}<p class="none muted">No song matches. Try another word, or add the song yourself.</p>{/each}
  {/snippet}
  <Song {id} onremove={id.startsWith('l:') ? () => (removing = songInfo(id)!) : undefined} />
</Split>
<input type="file" bind:this={file} accept=".mid,.midi,.mxl,.musicxml,.xml" hidden onchange={e => { open(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }}>

<Dialog bind:open={add} title="Add a song">
  {#if error}<p class="err" role="alert">{error}</p>{/if}
  {#if inAndroidApp()}<SiteSongs />{/if}
  <section class="panel">
    <h3>From a file</h3>
    <p class="small muted">MusicXML (.musicxml, .mxl) is best: it keeps both hands and printed fingerings. MIDI (.mid) works too. You can also drop a file anywhere on the page.</p>
    <div><button class="go" onclick={() => file.click()}>Choose file</button></div>
    <p class="small muted">On MuseScore.com, open a score, press Download and pick MusicXML or MIDI. In MuseScore Studio, use File, Export. Songs stay in this browser.</p>
    <p class="small">Free scores: <a href="https://www.mutopiaproject.org/cgibin/make-table.cgi?Instrument=Piano" target="_blank" rel="noopener">Mutopia (piano)</a>, <a href="https://musescore.com/sheetmusic?instrument=2&license=public_domain" target="_blank" rel="noopener">MuseScore, public domain</a>, <a href="https://commons.wikimedia.org/w/index.php?search=filemime%3Aaudio%2Fmidi&ns6=1" target="_blank" rel="noopener">Wikimedia Commons</a>.</p>
  </section>
  <section class="panel">
    <h3>Type a melody</h3>
    <label class="stack small">Notes, one beat each<textarea bind:value={melody} placeholder={['C4', 'E4', 'G4', 'C5', 'G4', 'E4', 'C4'].map(say).join(' ')}></textarea></label>
    <div class="row"><input type="text" placeholder="Name" aria-label="Name" bind:value={name}><button disabled={!melody.trim()} onclick={type}>Add melody</button></div>
  </section>
</Dialog>
<Dialog open={!!removing} title="Remove this song?">
  <p>“{removing?.title}” and your scores for it will be deleted from this browser. {plural(removing?.notes ?? 0, 'note')}.</p>
  <div class="row"><button class="go" onclick={() => { removeSong(removing!.id); removing = null; go('songs'); }}>Remove song</button><button onclick={() => (removing = null)}>Keep it</button></div>
</Dialog>
<style>.find { display: flex; gap: 8px; } .find input { flex: 1; min-width: 0; } .none { padding: 12px; }</style>