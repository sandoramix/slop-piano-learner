// Canvas colours, read from the page's CSS variables so both themes come from one place (app.css).
export const T = {
  bg: '', surface: '', ink: '', muted: '', line: '', soft: '', R: '', L: '', ok: '', bad: '', mark: '', onHand: '',
  keyW: '', keyB: '', keyLine: '', keyInk: '', font: '', felt: '', glow: '',
};
export function refreshTheme() {
  const s = getComputedStyle(document.documentElement), v = (n: string) => s.getPropertyValue(n).trim();
  Object.assign(T, {
    bg: v('--stage'), surface: v('--stage-surface'), ink: v('--stage-ink'), muted: v('--stage-muted'), line: v('--stage-line'), soft: v('--stage-soft'),
    R: v('--right'), L: v('--left'), ok: v('--stage-ok'), bad: v('--stage-bad'), mark: v('--stage-ink'), onHand: v('--on-hand'),
    keyW: v('--key-white'), keyB: v('--key-black'), keyLine: v('--key-line'), keyInk: v('--key-ink'), font: v('--font'), felt: v('--stage-line'), glow: v('--glow'),
  });
}
export const handColor = (h: string) => (h === 'L' ? T.L : T.R);

/** Match a canvas to its box and the screen's pixel density; returns a context in CSS pixels, or null while hidden. */
export function prep(c: HTMLCanvasElement): { g: CanvasRenderingContext2D; W: number; H: number } | null {
  const W = c.clientWidth, H = c.clientHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
  if (W < 10 || H < 10) return null;
  const w = Math.round(W * dpr), h = Math.round(H * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1;
  return { g, W, H };
}
export function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}
/** Small label on a filled pill, centred on (x, y) and kept inside 0..W. */
export function pill(g: CanvasRenderingContext2D, text: string, x: number, y: number, W: number, fill: string, ink: string, size = 13) {
  g.font = `700 ${size}px ${T.font}`;
  const w = g.measureText(text).width + size * 1.2, h = size * 1.75, cx = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, x));
  g.fillStyle = fill; rr(g, cx - w / 2, y - h / 2, w, h, h / 2); g.fill();
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, y + size * 0.05);
}
