<script lang="ts">
  import Search from '@lucide/svelte/icons/search';
  import Trash from '@lucide/svelte/icons/trash-2';
  import Upload from '@lucide/svelte/icons/upload';
  import Dialog from '../ui/Dialog.svelte';
  import Seg from '../ui/Seg.svelte';
  import Stars from '../ui/Stars.svelte';
  import { say, songTitle } from '../lib/names.svelte';
  import { go, href } from '../lib/router.svelte';
  import { difficulty } from '../lib/score';
  import { addMelody, allSongs, importFile, progress, removeSong, songs, type SongInfo } from '../lib/store.svelte';
  import { fmtTime, plural } from '../lib/util';

  let q = $state(''), level = $state<'all' | 'easy' | 'mid' | 'hard'>('all'), add = $state(false), error = $state(''), melody = $state(''), name = $state('');
  let file: HTMLInputElement, removing = $state<SongInfo | null>(null);
  const lv = (s: SongInfo) => s.level ?? difficulty(s.notes, s.sec);
  const word = (n: number) => (n <= 3 ? 'Easy' : n <= 6 ? 'Medium' : 'Hard');
  const shown = $derived(allSongs().filter(s => {
    const n = lv(s), hay = (s.title + ' ' + songTitle(s.id) + ' ' + (s.credit ?? '')).toLowerCase();
    return q.toLowerCase().split(/\s+/).every(w => hay.includes(w)) && (level === 'all' || word(n) === { easy: 'Easy', mid: 'Medium', hard: 'Hard' }[level]);
  }));
  const groups = $derived((['mine', 'classics', 'bundled'] as const).map(g => ({ g, name: { mine: 'Yours', classics: 'Learn these first', bundled: 'More songs' }[g], list: shown.filter(s => s.group === g).sort((a, b) => g === 'classics' ? lv(a) - lv(b) : 0) })).filter(x => x.list.length));
  async function open(f?: File) {
    if (!f) return; error = '';
    try { go('play', await importFile(f)); } catch (e: any) { error = `“${f.name}” could not be imported. ${e.message}`; add = true; }
  }
  function type() { try { go('play', addMelody(name.trim(), melody)); } catch (e: any) { error = e.message; } }
</script>

<div class="page">
  <div class="row head"><h1>Songs</h1><button class="go" onclick={() => { error = ''; add = true; }}><Upload size={18} /> Add a song</button></div>
  <div class="row">
    <label class="search"><Search size={18} /><input type="search" placeholder="Search by title or composer" bind:value={q} aria-label="Search songs"></label>
    <Seg label="Difficulty" value={level} options={[['all', 'All'], ['easy', 'Easy'], ['mid', 'Medium'], ['hard', 'Hard']] as const} onpick={v => (level = v)} />
  </div>
  {#if songs.error}<p class="err">{songs.error}</p>{/if}
  {#each groups as { g, name: title, list } (g)}
    <section class="stack">
      <h2>{title}</h2>
      <ul class="panel list">
        {#each list as s (s.id)}
          {@const log = progress.songs[s.id]}
          <li>
            <a href={href('play', s.id)}>
              <span class="t"><b>{songTitle(s.id)}</b><span class="small muted">{s.credit ?? ''}</span></span>
              <span class="small muted num m">{fmtTime(s.sec)}</span><span class="small m lv">{word(lv(s))}</span>
              <span class="st">{#if log?.plays}<Stars n={log.stars} />{/if}</span>
            </a>
            {#if g === 'mine'}<button class="icon plain" aria-label="Remove {s.title}" onclick={() => (removing = s)}><Trash size={18} /></button>{/if}
          </li>
        {/each}
      </ul>
    </section>
  {:else}<p>No song matches. Try another word, or add the song yourself.</p>{/each}
</div>
<input type="file" bind:this={file} accept=".mid,.midi,.mxl,.musicxml,.xml" hidden onchange={e => { open(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }}>

<Dialog bind:open={add} title="Add a song">
  {#if error}<p class="err" role="alert">{error}</p>{/if}
  <section class="panel stack">
    <h3>From a file</h3>
    <p class="small muted">MusicXML (.musicxml, .mxl) is best: it keeps both hands and printed fingerings. MIDI (.mid) works too. You can also drop a file anywhere on the page.</p>
    <div><button class="go" onclick={() => file.click()}>Choose file</button></div>
    <p class="small muted">On MuseScore.com, open a score, press Download and pick MusicXML or MIDI. In MuseScore Studio, use File, Export. Songs stay in this browser.</p>
  </section>
  <section class="panel stack">
    <h3>Type a melody</h3>
    <label class="stack small">Notes, one beat each<textarea bind:value={melody} placeholder={['C4', 'E4', 'G4', 'C5', 'G4', 'E4', 'C4'].map(say).join(' ')}></textarea></label>
    <div class="row"><input type="text" placeholder="Name" aria-label="Name" bind:value={name}><button disabled={!melody.trim()} onclick={type}>Add melody</button></div>
  </section>
</Dialog>
<Dialog open={!!removing} title="Remove this song?">
  <p>“{removing?.title}” and your scores for it will be deleted from this browser. {plural(removing?.notes ?? 0, 'note')}.</p>
  <div class="row"><button class="go" onclick={() => { removeSong(removing!.id); removing = null; }}>Remove song</button><button onclick={() => (removing = null)}>Keep it</button></div>
</Dialog>

<style>
  .head { justify-content: space-between; }
  .search { display: flex; align-items: center; gap: 8px; flex: 1 1 260px; position: relative; } .search :global(svg) { position: absolute; left: 12px; color: var(--muted); } .search input { width: 100%; padding-left: 38px; }
  .list { padding-block: 6px; } li { display: flex; align-items: center; } li + li { border-top: 1px solid var(--soft); }
  a { flex: 1; min-width: 0; display: grid; grid-template-columns: 1fr 3.5em 4.5em 62px; align-items: center; gap: 12px; padding: 11px 4px; text-decoration: none; }
  a:hover b { text-decoration: underline; text-underline-offset: 3px; }
  .t { display: grid; min-width: 0; line-height: 1.35; }
  @media (max-width: 560px) { a { grid-template-columns: 1fr auto; } .m:not(.lv) { display: none; } .st { grid-column: 2; } .st:empty { display: none; } }
</style>
