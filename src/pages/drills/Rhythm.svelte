<script lang="ts">
  import { click } from '../../lib/audio';
  import { rhythm, rhythmScore } from '../../lib/generate';
  import { input } from '../../lib/input.svelte';
  import { logDrill } from '../../lib/store.svelte';
  import Seg from '../../ui/Seg.svelte';
  import Sheet from '../../ui/Sheet.svelte';
  import Shell from './Shell.svelte';

  let { start }: { start: number } = $props();
  // svelte-ignore state_referenced_locally
  let level = $state(start), bpm = $state(72), pat = $state.raw(rhythm(start)), right = $state(0), total = $state(0);
  let running = $state(false), beat = $state(0), result = $state.raw<{ offs: (number | null)[]; extra: number; ok: boolean } | null>(null);
  let t0 = 0, taps: number[] = [], timers: ReturnType<typeof setTimeout>[] = [];
  const score = $derived(rhythmScore(pat, bpm));
  const stop = () => { timers.forEach(clearTimeout); timers = []; running = false; };
  $effect(() => stop);
  function go() {
    stop(); result = null; taps = []; running = true; beat = -4; const len = 60000 / bpm; t0 = performance.now() + 150 + 4 * len;
    for (let b = -4; b < pat.beats; b++) timers.push(setTimeout(() => { click(b % 4 === 0, Math.max(0, (t0 + b * len - performance.now()) / 1000)); beat = b; }, t0 + b * len - performance.now() - 40));
    timers.push(setTimeout(grade, 150 + (4 + pat.beats) * len + 100));
  }
  function tap(late = 0) { if (running) taps.push(performance.now() - t0 - late); }
  function grade() {
    running = false; const len = 60000 / bpm, win = Math.min(170, len * 0.28), left = taps.filter(t => t > -win);
    const offs = pat.onsets.map(o => { let bi = -1; left.forEach((t, i) => { const d = Math.abs(t - o * len); if (d <= win && (bi < 0 || d < Math.abs(left[bi] - o * len))) bi = i; }); return bi < 0 ? null : Math.round(left.splice(bi, 1)[0] - o * len); });
    const ok = offs.every(o => o !== null) && left.length === 0;
    result = { offs, extra: left.length, ok }; total++; if (ok) right++; logDrill('rhythm:' + level, ok, 0);
  }
  const fresh = (l = level) => { stop(); level = l; pat = rhythm(l); result = null; };
  $effect(() => input.onPress((_m, src) => tap(src === 'mic' ? input.latency * 1000 : 0)));
  function key(e: KeyboardEvent) { if (e.code === 'Space' && !document.querySelector('dialog[open]')) { e.preventDefault(); if (e.repeat) return; if (running) tap(); else go(); } }
  const bias = $derived.by(() => { const o = result?.offs.filter(x => x !== null) as number[] | undefined; return o?.length ? Math.round(o.reduce((a, b) => a + b, 0) / o.length) : 0; });
</script>
<svelte:window onkeydown={key} />
<Shell id="rhythm" title="Tap the rhythm" {right} {total}>
  <Seg label="Level" value={level} options={[[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']] as const} onpick={fresh} />
  <div class="panel card"><Sheet {score} scale={1.4} staves={['R']} /></div>
  {#if result}
    <p class="lead" role="status">{result.ok ? 'Every note in place.' : `${result.offs.filter(o => o !== null).length} of ${result.offs.length} in place${result.extra ? `, ${result.extra} extra` : ''}.`}{Math.abs(bias) >= 30 ? ` You tap about ${Math.abs(bias)} ms ${bias < 0 ? 'early' : 'late'}.` : ''}</p>
    <ol class="dots" aria-label="Each note">{#each result.offs as o, i (i)}<li class={{ hit: o !== null }}>{o === null ? 'missed' : Math.abs(o) < 45 ? 'good' : o < 0 ? 'early' : 'late'}</li>{/each}</ol>
    <div class="row"><button class={{ go: !result.ok }} onclick={go}>Again</button><button class={{ go: result.ok }} onclick={() => fresh()}>New rhythm</button></div>
  {:else if running}
    <p class="count num" aria-live="off">{beat < 0 ? 5 + beat : (beat % 4) + 1}</p>
    <button class="pad go" onpointerdown={e => { e.preventDefault(); tap(); }}>Tap here</button>
  {:else}
    <p class="muted">Four clicks, then tap the rhythm: space bar, any piano key, or the button.</p>
    <label class="row">Tempo <input type="range" min="50" max="130" bind:value={bpm} style="width:160px"><span class="num">{bpm}</span></label>
    <button class="go big" onclick={go}>Start</button>
  {/if}
</Shell>
<style>
  .card { width: min(720px, 100%); } .count { font-size: 3rem; font-weight: 800; line-height: 1; } .pad { width: min(420px, 90%); height: 110px; font-size: 1.3rem; touch-action: none; }
  .lead { font-size: 1.2rem; } .dots { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; } .dots li { padding: 3px 10px; border-radius: 8px; background: var(--soft); color: var(--bad); font-size: .95rem; } .dots .hit { background: var(--ok-soft); color: var(--ink); }
</style>
