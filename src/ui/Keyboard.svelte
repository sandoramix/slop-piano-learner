<script lang="ts" module>
  import type { HandView, Mark } from '../lib/draw/keys';
  import { fingerAll } from '../lib/fingering';
  import { planHand } from '../lib/hands';
  import { say } from '../lib/names.svelte';
  import { music } from '../lib/score';
  import { handColor } from '../lib/draw/theme';
  import { N, type Hand } from '../lib/util';

  /** "C4/R1 E4/R3" -> coloured keys, and a hand on them when one hand position covers them all. */
  export function fromText(keys: string): { marks: Map<number, Mark>; hands: HandView[]; lo: number; hi: number } {
    const marks = new Map<number, Mark>(), hands: HandView[] = [], all: number[] = [];
    const items = keys.split(' ').map(t => { const [n, h] = t.split('/'); return { name: n, midi: N(n), hand: h[0] as Hand, f: +h[1] || 0 }; });
    items.forEach(i => { marks.set(i.midi, { color: handColor(i.hand), label: i.f ? String(i.f) : say(i.name.slice(0, -1)), kind: 'target' }); all.push(i.midi); });
    for (const h of ['L', 'R'] as Hand[]) {
      const m = items.filter(i => i.hand === h && i.f);
      if (!m.length || new Set(m.map(i => i.f)).size !== m.length) continue;
      const sc = music({ [h]: `${m.map(i => i.name).join('+')}:w/${m.map(i => i.f).join(',')}` }); fingerAll(sc, false);
      const pose = planHand(sc, h).frames[0]?.pose; if (pose) hands.push({ hand: h, pose });
    }
    return { marks, hands, lo: Math.min(...all), hi: Math.max(...all) };
  }
</script>

<script lang="ts">
  // A keyboard on its own, for lessons and drills. The practice stage has its own copy of the drawing loop.
  import { camFor, fitRange, type KeysScene } from '../lib/draw/keys';
  import { input } from '../lib/input.svelte';
  import { prefs } from '../lib/store.svelte';
  import Piano from './Piano.svelte';

  interface Props { marks?: Map<number, Mark>; hands?: HandView[]; lo?: number; hi?: number; minKeys?: number; labels?: KeysScene['labels'] }
  let { marks = new Map(), hands = [], lo = 60, hi = 72, minKeys = 36, labels = prefs.labels }: Props = $props();
  let cv: Piano, wide = $state(900);
  // phones show two octaves, the ones with the marked keys: smaller keys could not be tapped
  const range = $derived.by((): [number, number] => {
    const r = fitRange(lo, hi, wide < 560 ? Math.min(minKeys, 24) : minKeys); if (wide >= 560 || r[1] - r[0] < 25) return r;
    const m = marks.keys().next().value ?? 60, a = Math.max(r[0], Math.min(r[1] - 23, m - (m % 12))); return [a, a + 23];
  }), cam = $derived(camFor(...range)), withHands = $derived(prefs.hands && hands.length > 0);
  $effect(() => { input.setRange(range[0], range[1]); });
  $effect(() => {
    let raf = 0; const c = cam, m = marks, h = hands, l = labels, w = withHands;
    const tick = (now: number) => { raf = requestAnimationFrame(tick); cv?.draw({ cam: c, marks: m, held: input.active, labels: l, hands: h, flat: prefs.handStyle === '2d', calm: prefs.calm, now }, w); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  });
</script>

<div class={['lacquer', { withHands }]} style:max-height="{(withHands ? 5.5 : 5) * wide / cam.n}px"><Piano bind:this={cv} bind:width={wide} /></div>

<style>
  div { width: 100%; height: clamp(120px, 20vh, 180px); }
  .withHands { height: clamp(150px, 29vh, 260px); }
  @media (max-height: 480px) { div { height: 104px; } .withHands { height: 140px; } }
</style>