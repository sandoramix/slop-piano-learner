<script lang="ts">
  // Slow purple light behind the pages. It swells when a note sounds.
  import { calm, light } from '../lib/glow';
  let el: HTMLElement;
  $effect(() => { let raf = 0; const tick = (now: number) => { raf = requestAnimationFrame(tick); light(el, now); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); });
</script>
<div bind:this={el} class={{ calm: calm() }} aria-hidden="true"><i class="a"></i><i class="b"></i><i class="c"></i></div>
<style>
  div { position: fixed; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; opacity: calc(var(--aurora) * (.62 + .38 * var(--e, 0))); }
  i { position: absolute; border-radius: 50%; will-change: transform; }
  .a { width: 90vmax; height: 60vmax; left: -34vmax; bottom: -34vmax; background: radial-gradient(closest-side, #7a34f5, transparent); animation: drift 26s ease-in-out infinite alternate; }
  .b { width: 80vmax; height: 70vmax; right: -28vmax; top: 6vmax; background: radial-gradient(closest-side, #5a22c8, transparent); animation: drift 34s ease-in-out infinite alternate-reverse; }
  .c { width: 50vmax; height: 40vmax; right: 14vmax; bottom: -22vmax; background: radial-gradient(closest-side, #a04bff, transparent); animation: drift 21s ease-in-out infinite alternate; }
  @keyframes drift { from { transform: translate(-5vmax, 2vmax) scale(.92); } to { transform: translate(7vmax, -4vmax) scale(1.12); } }
  .calm i { animation: none; } @media (prefers-reduced-motion: reduce) { i { animation: none; } }
</style>