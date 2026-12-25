<script lang="ts">
  // Keyboard with hands: 3D where the browser can, flat otherwise. The owner calls draw() every frame.
  import { drawKeys, keyAt, type KeysScene } from '../lib/draw/keys';
  import type { Keys3D } from '../lib/draw/keys3d';
  import { light } from '../lib/glow';
  import { pianoTouch } from './touch';

  let { width = $bindable(900) }: { width?: number } = $props();
  let gl = $state<HTMLCanvasElement>(), over: HTMLCanvasElement, k3: Keys3D | null = null, solid = $state(true), crop = $state(false), last: { s: KeysScene; hands: boolean } | null = null;
  $effect(() => {
    let off = false; const cv = gl; if (!cv) return;
    import('../lib/draw/keys3d').then(m => { if (off) return; try { k3 = new m.Keys3D(cv, over); } catch (e) { console.warn('No 3D here, using the flat keyboard', e); solid = false; } }, () => { solid = false; });
    return () => { off = true; k3?.dispose(); k3 = null; };
  });
  let box: HTMLElement;
  export function draw(s: KeysScene, hands: boolean) { light(box, s.now ?? performance.now()); last = { s, hands }; crop = hands && !s.palm; if (k3) k3.draw(s, hands); else if (!solid) drawKeys(over, { ...s, hands: [] }, false); }
  const hit = (x: number, y: number) => (k3 ? k3.keyAt(x, y) : last ? keyAt(over, last.s.cam, false, x, y) : null);
</script>
<div class={["piano", { crop }]} bind:this={box}>
  <b></b>
  {#if solid}<canvas bind:this={gl}></canvas>{/if}
  <canvas class="over" bind:this={over} bind:clientWidth={width} use:pianoTouch={hit} aria-label="Piano keyboard. Click keys, or use the letter keys A to K."></canvas>
  <i></i>
</div>
<style>
  .piano { position: relative; width: 100%; height: 100%; overflow: hidden; }
  i { position: absolute; inset: 0 0 auto; height: 22px; pointer-events: none; background: linear-gradient(#0a061a 0 5px, rgb(0 0 0 / .5) 5px, rgb(0 0 0 / .12) 60%, transparent); } i::before { content: ''; position: absolute; inset: 4px 0 auto; height: 1px; background: rgb(255 255 255 / .22); }
  /* light behind the hands and along the top edge of the keys: grows with the sound */
  b { position: absolute; inset: 0; background: radial-gradient(90% 75% at 50% 100%, #7d3cf0, transparent 75%); opacity: calc(.28 + .72 * var(--e, 0)); }
  i::after { content: ''; position: absolute; inset: 0 0 -26px; background: linear-gradient(rgb(140 80 255) 0 5px, rgb(104 52 226 / .5) 5px, rgb(104 52 226 / .16) 55%, transparent); opacity: calc(.12 + .88 * var(--e, 0)); }
  .crop canvas { mask-image: linear-gradient(#000 calc(100% - 22px), transparent); }   /* the hand fades out below the fingers */
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; } .over { touch-action: none; }
</style>
