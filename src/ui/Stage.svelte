<script lang="ts">
  // What you look at while playing: sheet music and/or falling notes, above a keyboard with your hands on it.
  import { camFor, fitRange, phoneRange, type Cam, type HandView, type Mark } from '../lib/draw/keys';
  import { drawLane, noteAt } from '../lib/draw/lane';
  import { handColor, T } from '../lib/draw/theme';
  import { nextMove, poseAtTime } from '../lib/hands';
  import { input } from '../lib/input.svelte';
  import { player } from '../lib/player.svelte';
  import { prefs } from '../lib/store.svelte';
  import { clamp, keyX, type Hand } from '../lib/util';
  import Sheet from './Sheet.svelte';
  import Piano from './Piano.svelte';

  /** blind = reading test: nothing on the keyboard gives the notes away */
  let { view: asked = prefs.view, blind = false, tall = true }: { view?: 'falling' | 'sheet' | 'both'; blind?: boolean; tall?: boolean } = $props();
  let lane = $state<HTMLCanvasElement>(), keys: Piano, wide = $state(900), shown = $state(21), stageH = $state(0), keysH = $state(0);
  // a phone on its side has no room for both views
  const flat = matchMedia('(max-height: 480px)'); let short = $state(flat.matches);
  $effect(() => { const f = () => (short = flat.matches); flat.addEventListener('change', f); return () => flat.removeEventListener('change', f); });
  const view = $derived(short && asked === 'both' ? 'sheet' : asked);
  const withHands = $derived(prefs.hands && !blind);
  const cam: Cam = { x0: 0, n: 21 };
  let full: Cam = { x0: 0, n: 21 }, dragged = 0;

  $effect(() => {                                       // the piece or the screen changed: choose the visible keys
    void player.version; const sc = player.score; if (!sc) return;
    full = camFor(...(wide < 560 ? phoneRange : fitRange)(sc.lo, sc.hi));
    cam.n = prefs.kb === 'fit' ? full.n : Math.min(full.n, Math.max(8, wide / 44));
    shown = cam.n;
    cam.x0 = clamp(keyX(sc.notes[0]?.midi ?? 60) - cam.n / 2, full.x0, full.x0 + full.n - cam.n); dragged = 0;
  });
  function hands(now: number): HandView[] {
    const out: HandView[] = [], t = player.handTime(); void now;
    for (const h of ['L', 'R'] as Hand[]) {
      const plan = player.plans[h], mine = player.handPick === 'both' || player.handPick === h;
      if (!plan || (!mine && player.otherPick === 'hide')) continue;
      const pose = poseAtTime(plan, t); if (!pose) continue;
      const mv = mine ? nextMove(plan, t) : null, away = mv ? (mv.t - t) / player.speed : 9;
      // show a move once it is the next thing the hand does, or close in time
      const soon = mv && (away < 2.6 || plan.frames[plan.segs[mv.seg].first - 1]?.t <= t + 0.01) && mv.t < player.endT;
      out.push({ hand: h, pose, dim: !mine, next: soon ? { move: mv, pose: plan.frames[plan.segs[mv.seg].first].pose, near: clamp(1.25 - away / 2.6, 0.25, 1) } : null });
    }
    return out;
  }
  $effect(() => {
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick); player.frame(now);
      if (!player.score) return;
      const cur = player.current();
      if (prefs.kb === 'follow' && cur.length && now > dragged) {
        const c = cur.reduce((a, n) => a + keyX(n.midi), 0) / cur.length, want = clamp(c - cam.n / 2, full.x0, full.x0 + full.n - cam.n);
        if (Math.abs(want - cam.x0) > cam.n * 0.12) cam.x0 += (want - cam.x0) * 0.09;
      }
      const marks = new Map<number, Mark>();
      if (!blind) {
        if (player.mode === 'free') for (let k = 3; k >= 1; k--) player.steps[player.ptr + k]?.notes.forEach(n => { if (player.ptr + k < player.endPtr) marks.set(n.midi, { color: handColor(n.hand), label: '', kind: 'ahead' }); });
        cur.forEach(n => marks.set(n.midi, { color: handColor(n.hand), label: String(n.f || ''), kind: 'target' }));
      }
      for (const [m, f] of player.flashes) { if (f.until < now) player.flashes.delete(m); else marks.set(m, { color: f.kind === 'good' ? T.ok : T.bad, kind: f.kind }); }
      if (lane && view !== 'sheet') drawLane(lane, cam);
      keys?.draw({ cam, marks, held: input.active, labels: prefs.labels, hands: withHands ? hands(now) : [], flat: prefs.handStyle === '2d', calm: prefs.calm, now }, withHands);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  });
  // falling notes: tap one to go there; on a zoomed keyboard, drag sideways
  let from: { x: number; x0: number } | null = null;
  function lift(e: PointerEvent) { if (from && Math.abs(e.clientX - from.x) < 6) { const n = noteAt(lane!, e.clientX, e.clientY); if (n) { dragged = 0; player.seekNote(n); } } from = null; }
  const drag = (e: PointerEvent) => { if (!from || prefs.kb === 'fit' || (Math.abs(e.clientX - from.x) < 6 && dragged < performance.now())) return; dragged = performance.now() + 4000; cam.x0 = clamp(from.x0 - (e.clientX - from.x) / wide * cam.n, full.x0, full.x0 + full.n - cam.n); };
</script>

<div bind:clientHeight={stageH} class={[`stage lacquer ${view} ${prefs.kbSize}`, { tall, withHands }]}>
  {#if view !== 'falling' && player.score}
    <div class="paper"><Sheet score={player.score} version={player.version} live fingers={prefs.sheetNums && !blind} max={view === 'both' ? Math.max(90, Math.min(0.62 * (stageH - keysH), stageH - keysH - 110)) : 0} onnote={blind ? undefined : n => player.seekNote(n)} /></div>
  {/if}
  {#if view !== 'sheet'}
    <canvas class={['lane', { zoomed: prefs.kb !== 'fit' }]} bind:this={lane} aria-hidden="true"
      onpointerdown={e => { from = { x: e.clientX, x0: cam.x0 }; lane!.setPointerCapture(e.pointerId); }} onpointermove={drag} onpointerup={lift} onpointercancel={() => (from = null)}></canvas>
  {/if}
  <div class="keys" bind:clientHeight={keysH} style:max-height="{(withHands ? 5.5 : 5) * wide / shown}px"><Piano bind:this={keys} bind:width={wide} /></div>
</div>

<style>
  .stage { display: flex; flex-direction: column; min-height: 0; background: var(--stage); overflow: hidden; height: clamp(360px, 62vh, 620px); --kh: 1; }
  .tall { flex: 1; height: auto; }
  .lane { flex: 1 1 0; min-height: 60px; width: 100%; height: 0; display: block; cursor: pointer; }
  .zoomed { touch-action: none; cursor: grab; }
  .paper { position: relative; flex: 1 1 0; min-height: 90px; }
  .both .paper { flex: none; border-bottom: 1px solid var(--line); }
  .keys { flex: none; width: 100%; display: block; touch-action: none; height: calc(clamp(84px, 19vh, 165px) * var(--kh)); }
  .withHands .keys { height: calc(clamp(130px, 28vh, 250px) * var(--kh)); }
  @media (max-height: 480px) { .keys { height: 130px; } .withHands .keys { height: calc(36vh * var(--kh)); } .lane { min-height: 40px; } }
  .small { --kh: .8; } .mini { --kh: .62; }
</style>
