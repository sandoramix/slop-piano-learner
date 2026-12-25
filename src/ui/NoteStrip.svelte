<script lang="ts">
  // The whole piece as a strip of notes, bright up to where it has played. Drag or use the arrow keys to move.
  import { handColor, prep, T } from '../lib/draw/theme';
  import { listen } from '../lib/listen.svelte';
  import type { Score } from '../lib/score';
  import { fmtTime } from '../lib/util';
  let { id, score }: { id: string; score: Score } = $props();
  let cv: HTMLCanvasElement, w = $state(0);
  const a = $derived(score.notes[0]?.t ?? 0), b = $derived(Math.max(a + 0.1, ...score.notes.map(n => n.t + n.d)));
  const at = $derived(listen.key === id ? Math.max(a, listen.pos) : a);
  $effect(() => {
    void w; const p = prep(cv); if (!p) return; const { g, W, H } = p, span = Math.max(12, score.hi - score.lo + 1), rh = Math.max(2.5, (H - 10) / span);
    g.clearRect(0, 0, W, H);
    for (const n of score.notes) { g.globalAlpha = n.t <= at && at > a ? 1 : 0.42; g.fillStyle = handColor(n.hand); g.fillRect((n.t - a) / (b - a) * W, 5 + (score.hi - n.midi) / span * (H - 10), Math.max(1.5, n.d / (b - a) * W - 0.5), rh); }
    g.globalAlpha = 1; if (at > a) { g.fillStyle = T.ink; g.fillRect(Math.min(W - 2, (at - a) / (b - a) * W), 0, 2, H); }
  });
</script>
<div class="strip"><canvas bind:this={cv} bind:clientWidth={w} aria-hidden="true"></canvas>
  <input type="range" min={a} max={b} step="0.1" value={at} aria-label="Position in the piece" aria-valuetext="{fmtTime(at - a)} of {fmtTime(b - a)}" oninput={e => listen.seek(id, score, +e.currentTarget.value)}></div>
<span class="small muted num">{fmtTime(at - a)} / {fmtTime(b - a)}</span>
<style>
  .strip { position: relative; flex: 1; min-width: 80px; height: 52px; border-radius: 8px; background: var(--soft); overflow: hidden; } .strip:has(:focus-visible) { outline: 2px solid var(--mark); outline-offset: 2px; }
  canvas { width: 100%; height: 100%; display: block; } input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; } span { white-space: nowrap; }
</style>