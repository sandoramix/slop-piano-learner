<script lang="ts">
  // The opening of a piece on the piano: hands in their starting place, and a button to watch them play and move.
  import { onDestroy } from 'svelte';
  import Play from '@lucide/svelte/icons/play';
  import Square from '@lucide/svelte/icons/square';
  import { playPhrase, stopPhrase } from '../lib/audio';
  import { camFor, fitRange, phoneRange, type HandView, type Mark } from '../lib/draw/keys';
  import { handColor } from '../lib/draw/theme';
  import { nextMove, planHand, poseAtTime, type HandPlan } from '../lib/hands';
  import { input } from '../lib/input.svelte';
  import type { Score } from '../lib/score';
  import { prefs } from '../lib/store.svelte';
  import { clamp, type Hand } from '../lib/util';
  import HandStyle from './HandStyle.svelte';
  import Piano from './Piano.svelte';

  let { score, seconds = 14 }: { score: Score; seconds?: number } = $props();
  let piano: Piano, wide = $state(800), playing = $state(false), t0 = 0;
  const start = $derived(score.notes[0]?.t ?? 0), clip = $derived(score.notes.filter(n => n.t < start + seconds)), end = $derived(Math.max(start, ...clip.map(n => n.t + n.d)));
  const plans = $derived((['L', 'R'] as Hand[]).filter(h => score.notes.some(n => n.hand === h)).map(h => planHand(score, h)) as HandPlan[]);
  const range = $derived((wide < 560 ? phoneRange : fitRange)(Math.min(...clip.map(n => n.midi)), Math.max(...clip.map(n => n.midi)))), cam = $derived(camFor(...range));
  function stop() { stopPhrase(); playing = false; }
  function toggle() { if (playing) { stop(); return; } t0 = performance.now() + 50; playPhrase(clip.map(n => ({ midi: n.midi, t: n.t - start, d: n.d, v: n.v, ring: n.ring, hand: n.hand }))); playing = true; }
  $effect(() => { void score; return stop; }); onDestroy(stop);
  $effect(() => { input.setRange(range[0], range[1]); });
  $effect(() => {
    let raf = 0; const c = cam, ps = plans, notes = clip;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      let t = playing ? start + Math.max(0, (now - t0) / 1000) : start; if (t > end + 0.4) { playing = false; t = start; }
      const marks = new Map<number, Mark>(), hands: HandView[] = [];
      for (const n of notes) if (n.t <= t + 0.01 && n.t + n.d * 0.92 > t) marks.set(n.midi, { color: handColor(n.hand), label: String(n.f || ''), kind: 'target' });
      for (const p of ps) {
        const pose = poseAtTime(p, t); if (!pose) continue;
        const mv = playing ? nextMove(p, t) : null, away = mv ? mv.t - t : 9;
        hands.push({ hand: p.hand, pose, next: mv && away < 2 && mv.t < end ? { move: mv, pose: p.frames[p.segs[mv.seg].first].pose, near: clamp(1.2 - away / 2, 0.25, 1) } : null });
      }
      piano?.draw({ cam: c, marks, held: input.active, labels: prefs.labels, hands, flat: prefs.handStyle === '2d', palm: true, calm: prefs.calm, now }, true);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  });
</script>
<div class="pre"><div style:height="min(clamp(200px, 40vh, 380px), {9.4 * wide / cam.n}px)">
  <Piano bind:this={piano} bind:width={wide} /></div>
  <div class="bar"><HandStyle /><button onclick={toggle}>{#if playing}<Square size={15} fill="currentColor" /> Stop{:else}<Play size={15} fill="currentColor" /> Watch and listen{/if}</button></div>
</div>
<style>.pre { position: relative; } .bar { position: absolute; right: 12px; bottom: 12px; display: flex; gap: 8px; } .bar :global(.seg) { background: var(--surface); }
  @media (max-width: 600px) { .bar { position: static; justify-content: space-between; padding: 10px 12px; border-top: 1px solid var(--line); } }
</style>