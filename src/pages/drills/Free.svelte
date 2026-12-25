<script lang="ts">
  import { Chord } from 'tonal';
  import Circle from '@lucide/svelte/icons/circle';
  import Square from '@lucide/svelte/icons/square';
  import { click, playPhrase } from '../../lib/audio';
  import { KEYS } from '../../lib/generate';
  import { input } from '../../lib/input.svelte';
  import { parseMIDI, writeMIDI } from '../../lib/midi';
  import { saveSong } from '../../lib/store.svelte';
  import { dropOvertones, fmtTime, pcName } from '../../lib/util';
  import type { Mark } from '../../lib/draw/keys';
  import { T } from '../../lib/draw/theme';
  import { say, sayNote } from '../../lib/names.svelte';
  import Keyboard from '../../ui/Keyboard.svelte';
  import Shell from './Shell.svelte';

  const SCALES: Record<string, number[]> = { none: [], pentatonic: [0, 2, 4, 7, 9], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], blues: [0, 3, 5, 6, 7, 10] };
  let scale = $state('none'), root = $state(0), metro = $state(false), bpm = $state(80), rec = $state(false), secs = $state(0), take = $state.raw<{ midi: number; t: number; d: number }[]>([]), msg = $state('');
  const playing = $derived.by(() => { const real = dropOvertones(input.heard); return input.heard.filter(m => real.includes(m) || input.held.has(m)); });
  const chord = $derived(playing.length > 2 ? Chord.detect(playing.map(m => pcName(m)))[0]?.replace(/M(?=$|\/)/, '') ?? '' : '');
  const marks = $derived(new Map<number, Mark>(SCALES[scale].length ? Array.from({ length: 49 }, (_, i) => 36 + i).filter(m => SCALES[scale].includes((m - root + 120) % 12)).map(m => [m, { color: T.ok, kind: 'hint' }]) : []));
  $effect(() => { if (!metro) return; let n = 0; const id = setInterval(() => click(n++ % 4 === 0), 60000 / bpm); return () => clearInterval(id); });

  let t0 = 0; const open = new Map<number, number>(); let notes: { midi: number; t: number; d: number }[] = [];
  const now = () => (performance.now() - t0) / 1000;
  const close = (m: number) => { const s = open.get(m); if (s === undefined) return; open.delete(m); notes.push({ midi: m, t: s, d: Math.max(0.1, now() - s) }); };
  $effect(() => input.onPress(m => { if (!rec) return; close(m); open.set(m, now()); }));
  $effect(() => input.onTick(() => { if (!rec) return; secs = now(); for (const m of open.keys()) if (!input.active.has(m)) close(m); }));
  function record() {
    msg = '';
    if (!rec) { t0 = performance.now(); notes = []; open.clear(); take = []; secs = 0; rec = true; return; }
    [...open.keys()].forEach(close); rec = false; const first = Math.min(...notes.map(n => n.t));
    take = notes.map(n => ({ ...n, t: n.t - first })).sort((a, b) => a.t - b.t);
  }
  const name = () => 'Recording ' + new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  function download() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([writeMIDI(take) as BlobPart], { type: 'audio/midi' })); a.download = name().replace(/[^\w -]+/g, '-') + '.mid'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function keep() { try { const sc = parseMIDI(writeMIDI(take)); sc.title = name(); saveSong(sc); msg = 'Saved in Songs.'; } catch (e: any) { msg = e.message; } }
</script>
<Shell id="free" title="Free play">
  <p class="name">{(chord && say(chord)) || (playing.length ? playing.slice(0, 6).map(sayNote).join(' ') : ' ')}</p>
  <p class="muted">{chord ? playing.map(sayNote).join(' ') : 'Play a chord and its name appears here.'}</p>
  <div class="row mid">
    <label class="row">Light up <select bind:value={scale}><option value="none">nothing</option><option value="pentatonic">pentatonic</option><option value="major">major</option><option value="minor">minor</option><option value="blues">blues</option></select></label>
    {#if scale !== 'none'}<label class="row">in <select bind:value={root}>{#each KEYS as k, i (k)}<option value={i}>{say(k)}</option>{/each}</select></label>{/if}
    <button class={{ on: metro }} aria-pressed={metro} onclick={() => (metro = !metro)}>Metronome</button>
    <label class="row"><input type="number" min="30" max="240" value={bpm} onchange={e => (bpm = Math.max(30, Math.min(240, +e.currentTarget.value || 80)))} aria-label="Beats per minute"> bpm</label>
  </div>
  <div class="row mid">
    <button class={{ go: !rec }} onclick={record}>{#if rec}<Square size={18} fill="currentColor" /> Stop <span class="num">{fmtTime(secs)}</span>{:else}<Circle size={18} fill="currentColor" /> Record{/if}</button>
    {#if take.length}<button onclick={() => playPhrase(take)}>Play back</button><button onclick={keep}>Save to songs</button><button onclick={download}>Download MIDI</button>{/if}
  </div>
  <p role="status">{msg}</p>
  {#snippet keys()}<Keyboard {marks} lo={36} hi={84} minKeys={49} />{/snippet}
</Shell>
<style>.name { font-size: clamp(2.4rem, 9vw, 4.5rem); font-weight: 800; line-height: 1.1; min-height: 1.1em; } .mid { justify-content: center; }</style>
