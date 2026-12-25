// Mouse and multi-touch playing on a keyboard canvas. Sliding moves to the next key.
import { input } from '../lib/input.svelte';

export function pianoTouch(el: HTMLCanvasElement, hit: (x: number, y: number) => number | null) {
  const down = new Map<number, number | null>();
  const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return hit(e.clientX - r.left, e.clientY - r.top); };
  const start = (e: PointerEvent) => { e.preventDefault(); el.setPointerCapture(e.pointerId); const m = at(e); down.set(e.pointerId, m); if (m !== null) input.press(m); };
  const move = (e: PointerEvent) => {
    if (!down.has(e.pointerId)) return;
    const m = at(e), old = down.get(e.pointerId)!; if (m === old) return;
    if (old !== null) input.release(old); down.set(e.pointerId, m); if (m !== null) input.press(m);
  };
  const end = (e: PointerEvent) => { const m = down.get(e.pointerId); down.delete(e.pointerId); if (m != null) input.release(m); };
  el.addEventListener('pointerdown', start); el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  return { destroy() { down.forEach(m => { if (m !== null) input.release(m); }); } };
}
