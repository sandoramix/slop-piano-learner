<script lang="ts" module>let made = 0;</script>
<script lang="ts">
  // A piece on the piano: hands in their starting place, a button to watch them play, and the whole piece as a strip to jump in.
  import { onDestroy, untrack } from 'svelte';
  import { camFor, fitRange, phoneRange, type Cam, type HandView, type Mark } from '../lib/draw/keys';
  import { handColor } from '../lib/draw/theme';
  import { nextMove, planHand, poseAtTime, type HandPlan } from '../lib/hands';
  import { input } from '../lib/input.svelte';
  import { listen } from '../lib/listen.svelte';
  import type { Score } from '../lib/score';
  import { prefs } from '../lib/store.svelte';
  import { clamp, type Hand } from '../lib/util';
  import HandStyle from './HandStyle.svelte';
  import NoteStrip from './NoteStrip.svelte';
  import Piano from './Piano.svelte';
  import PlayDot from './PlayDot.svelte';

  /** id: the song, so that its button in the list plays the same thing */
  let { score, id: song = '' }: { score: Score; id?: string } = $props();
  // svelte-ignore state_referenced_locally
  const id = song || 'preview ' + ++made;
  let piano: Piano, wide = $state(800);
  const start = $derived(score.notes[0]?.t ?? 0), long = $derived(Math.max(0, ...score.notes.map(n => n.d)));
  const plans = $derived((['L', 'R'] as Hand[]).filter(h => score.notes.some(n => n.hand === h)).map(h => planHand(score, h)) as HandPlan[]);
  const range = $derived((wide < 560 ? phoneRange : fitRange)(score.lo, score.hi)), full = $derived(camFor(...range)), shown = $derived(Math.min(full.n, wide < 560 ? 21 : 32));
  onDestroy(() => { if (listen.key === id) listen.stop(); });
  $effect(() => { input.setRange(range[0], range[1]); });
  $effect(() => {
    let raf = 0, first = true; const f = full, ps = plans, notes = score.notes, c: Cam = { x0: f.x0, n: shown }, d = long, s0 = start;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const mine = listen.key === id, on = mine && listen.on, t = mine ? Math.max(s0, listen.time(now)) : s0;
      const marks = new Map<number, Mark>(), hands: HandView[] = []; let mid = 0;
      for (const n of notes) { if (n.t > t + 0.01) break; if (n.t >= t - d && n.t + (n.hold ?? n.d * 0.92) > t) marks.set(n.midi, { color: handColor(n.hand), label: String(n.f || ''), kind: 'target' }); }
      for (const p of ps) {
        const pose = poseAtTime(p, t); if (!pose) continue; mid += pose.x / ps.length;
        const mv = on ? nextMove(p, t) : null, away = mv ? mv.t - t : 9;
        hands.push({ hand: p.hand, pose, next: mv && away < 2 ? { move: mv, pose: p.frames[p.segs[mv.seg].first].pose, near: clamp(1.2 - away / 2, 0.25, 1) } : null });
      }
      const want = clamp(mid - c.n / 2, f.x0, f.x0 + f.n - c.n); c.x0 = first ? want : c.x0 + (want - c.x0) * 0.05; first = false;
      piano?.draw({ cam: c, marks, held: input.active, labels: prefs.labels, hands, flat: prefs.handStyle === '2d', palm: true, calm: prefs.calm, now }, true);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  });
  const toggle = () => void listen.toggle(id, () => untrack(() => score));
</script>
<div class="pre"><div style:height="min(clamp(190px, 38vh, 360px), {9.4 * wide / shown}px)">
  <Piano bind:this={piano} bind:width={wide} /></div>
  <div class="bar"><PlayDot {id} label={score.title || 'the example'} size={52} onclick={toggle} /><NoteStrip {id} {score} /><span class="hs"><HandStyle /></span></div>
</div>
<style>.bar { display: flex; align-items: center; gap: 14px; padding: 12px var(--pad); background: var(--surface); border-block: 1px solid var(--line); }
  @media (max-width: 600px) { .bar { gap: 10px; padding: 10px 14px; } .hs { display: none; } }
</style>