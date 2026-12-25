<script lang="ts">
  import { untrack } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import Dialog from '#ui/Dialog.svelte';
  import Song from '#ui/detail/Song.svelte';
  import Seg from '#ui/Seg.svelte';
  import Split from '#ui/Split.svelte';
  import SiteSongs from '#ui/SiteSongs.svelte';
  import { inAndroidApp } from '#lib/updater.svelte.ts';
  import SongRow from '#ui/SongRow.svelte';
  import { say, songTitle } from '#lib/names.svelte.ts';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { pathOf } from '#lib/slug.ts';
  import { go, href } from '#lib/nav.ts';
  import { addMelody, allSongs, importFiles, levelOf, levelWord, prefs, removeSong, songAt, songInfo, songs, type Group, type Kin, type SongInfo } from '#lib/store.svelte.ts';
  import { plural } from '#lib/util.ts';
  const arg = $derived(page.params.id ?? ''), asked = $derived(songAt(arg));
  // links from before songs had short names
  $effect(() => { if (asked && pathOf(asked) !== arg) void goto(href('songs', asked), { replace: true, reset: false }); });

  let q = $state(''), level = $state('All'), add = $state(false), error = $state(''), melody = $state(''), name = $state('');
  let file: HTMLInputElement, removing = $state<SongInfo | null>(null);
  const NAMES: [Group, string][] = [['classics', 'Course'], ['slavic', 'Slavic'], ['famous', 'Famous'], ['extra', 'Extra'], ['mine', 'Yours']];
  const ofLevel = $derived(allSongs().filter(s => level === 'All' || levelWord(levelOf(s)) === level));
  const parts = $derived(NAMES.filter(([g]) => allSongs().some(s => s.group === g))), part = $derived(parts.some(p => p[0] === prefs.section) ? prefs.section : 'classics');
  let kin = $state<Kin | 'all'>('all');
  const KIN: [Kin | 'all', string][] = [['all', 'All'], ['ukrainian', 'Ukrainian'], ['folk', 'Other folk'], ['classical', 'Composers']];
  // one section at a time; a search looks in all of them
  const words = $derived(q.toLowerCase().split(/\s+/).filter(Boolean));
  const groups = $derived(parts.filter(([g]) => words.length || g === part).map(([g, name]) => ({ g, name, list: ofLevel.filter(s => { if (s.group !== g || (g === 'slavic' && !words.length && kin !== 'all' && s.kin !== kin)) return false; const hay = (s.title + ' ' + songTitle(s.id) + ' ' + (s.credit ?? '')).toLowerCase(); return words.every(w => hay.includes(w)); }).sort((a, b) => (g === 'mine' ? 0 : levelOf(a) - levelOf(b))) })).filter(x => x.list.length));
  const count = $derived(groups.reduce((n, x) => n + x.list.length, 0));
  // a song opened by a link shows its own section
  $effect(() => { const s = asked && songInfo(asked); if (s) untrack(() => { prefs.section = s.group; if (s.kin !== kin) kin = 'all'; }); });
  let top: HTMLElement;
  function pick(g: Group) { prefs.section = g; q = ''; top.closest('.list')!.scrollTop = 0; scrollTo(0, 0); }
  const id = $derived(asked ?? groups[0]?.list[0].id ?? 'b:Ode to Joy');
  // next to the list, the song that plays also opens, so its hands can be watched. On a phone the list stays.
  const single = matchMedia('(max-width: 640px), (max-width: 860px) and (min-height: 481px)');
  const show = (id: string) => { if (!single.matches) void goto(href('songs', id), { replace: true, reset: false }); };
  async function open(files: File[]) {
    if (!files.length) return; error = '';
    const r = await importFiles(files); error = r.error;
    if (error) add = true; else if (r.ids.length === 1) go('play', r.ids[0]); else { add = false; q = ''; }
  }
  function type() { try { go('play', addMelody(name.trim(), melody)); } catch (e: any) { error = e.message; } }
</script>

<Split title="Songs" page="songs" open={!!arg}>
  {#snippet tools()}
    <div class="find" bind:this={top}><input type="search" placeholder="Search all songs" bind:value={q} aria-label="Search songs"><button onclick={() => { error = ''; add = true; }}><Plus size={18} /> Add</button></div>
    <nav class="parts" aria-label="Sections">{#each parts as [g, name] (g)}<button aria-pressed={!words.length && g === part} onclick={() => pick(g)}>{name}</button>{/each}</nav>
    {#if part === 'slavic' && !words.length}<div class="kin small"><Seg label="Slavic songs" value={kin} options={KIN} onpick={v => { kin = v; top.closest('.list')!.scrollTop = 0; }} /></div>{/if}
    <div class="meta small muted"><span>{plural(count, 'song')}{words.length ? ' found' : ''}</span><select aria-label="Difficulty" bind:value={level}><option value="All">Any level</option>{#each ['Easy', 'Medium', 'Hard'] as l (l)}<option>{l}</option>{/each}</select></div>
    {#if songs.error}<p class="err small">{songs.error}</p>{/if}
  {/snippet}
  {#snippet list()}
    {#each groups as { g, name: title, list } (g)}
      {#if words.length}<h2 class="group">{title}</h2>{/if}
      {#each list as s (s.id)}<SongRow {s} current={s.id === id} onplay={() => show(s.id)} />{/each}
    {:else}<p class="none muted">No song matches. Try another word or level, or add the song yourself.</p>{/each}
  {/snippet}
  <Song {id} onremove={id.startsWith('l:') ? () => (removing = songInfo(id)!) : undefined} />
</Split>
<input type="file" bind:this={file} accept=".mid,.midi,.mxl,.musicxml,.xml" multiple hidden onchange={e => { void open([...e.currentTarget.files ?? []]); e.currentTarget.value = ''; }}>

<Dialog bind:open={add} title="Add a song">
  {#if error}<p class="err" role="alert">{error}</p>{/if}
  {#if inAndroidApp()}<SiteSongs />{/if}
  <section class="panel">
    <h3>From a file</h3>
    <p class="small muted">MusicXML (.musicxml, .mxl) is best: it keeps both hands and printed fingerings. MIDI (.mid) works too. Pick one or many. You can also drop files anywhere on the page.</p>
    <div><button class="go" onclick={() => file.click()}>Choose files</button></div>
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
<style>
  .parts { display: flex; margin: 4px 0 0; border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  .parts button { flex: 1; min-height: 42px; padding: 6px 8px; border: 0; border-bottom: 3px solid transparent; border-radius: 0; background: none; color: var(--muted); } .parts button:hover { color: var(--ink); } .parts button[aria-pressed=true] { color: var(--ink); border-bottom-color: var(--go); font-weight: 650; }
  .kin :global(.seg) { width: 100%; } .kin :global(.seg button) { flex: 1; padding-inline: 6px; white-space: nowrap; }
  .meta { display: flex; align-items: center; justify-content: space-between; } .meta select { min-height: 34px; padding-block: 3px; color: var(--ink); }
  .find { display: flex; gap: 8px; } .find input { flex: 1; min-width: 0; } .none { padding: 12px; }</style>