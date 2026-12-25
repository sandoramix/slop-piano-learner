// The keyboard seen from above, with hands on it: where they are, where they go next, and how to get there.
import { describeMove, type Move, type Pose } from '../hands';
import { sayNote, sayPc } from '../names.svelte';
import { clamp, isBlack, keyX, type Hand } from '../util';
import { handColor, pill, prep, rr, T } from './theme';

/** Which part of the keyboard is visible, in white-key units. */
export interface Cam { x0: number; n: number }
/** Whole octaves around the notes of a piece, at least three. */
export function fitRange(lo: number, hi: number, minKeys = 36): [number, number] {
  let a = lo - (lo % 12), b = hi + (11 - (hi % 12));
  while (b - a + 1 < minKeys) { if (a >= 33 && (b >= 96 || (a + b) / 2 > 62)) a -= 12; else if (b <= 96) b += 12; else break; }
  return [Math.max(21, a), Math.min(108, b)];
}
/** Phones: only the keys the piece needs, plus room for the hand, so each key stays wide enough to see. */
export function phoneRange(lo: number, hi: number): [number, number] {
  let a = lo - 3, b = hi + 3; if (isBlack(a)) a--; if (isBlack(b)) b++;
  while (keyX(b) - keyX(a) < 13) { a -= isBlack(a - 1) ? 2 : 1; if (keyX(b) - keyX(a) < 13) b += isBlack(b + 1) ? 2 : 1; }
  return [Math.max(21, a), Math.min(108, b)];
}
export function camFor(lo: number, hi: number): Cam { const x0 = keyX(lo) - 0.5; return { x0, n: keyX(hi) + 0.5 - x0 }; }
export const px = (cam: Cam, W: number, u: number) => (u - cam.x0) / cam.n * W;
/** Left edge and width of a key's column. */
export function keyBox(cam: Cam, W: number, m: number): [number, number] {
  const w = W / cam.n, c = px(cam, W, keyX(m)), kw = isBlack(m) ? w * 0.6 : w;
  return [c - kw / 2, kw];
}

export interface Mark { color: string; label?: string; kind: 'target' | 'ahead' | 'good' | 'bad' | 'hint' }
export interface HandView { hand: Hand; pose: Pose; dim?: boolean; next?: { move: Move; pose: Pose; near: number } | null }
export interface KeysScene { cam: Cam; marks: Map<number, Mark>; held: Set<number>; labels: 'all' | 'c' | 'none'; hands: HandView[]; flat?: boolean; palm?: boolean; calm: boolean; now: number }

/** Share of the canvas used by the keys; the rest is room for the hands. */
export const keyShare = (withHands: boolean) => (withHands ? 0.66 : 1);
const BLACK = 0.62;

export function drawKeys(cv: HTMLCanvasElement, s: KeysScene, withHands: boolean) {
  const p = prep(cv); if (!p) return;
  const { g, W, H } = p, kh = H * keyShare(withHands), w = W / s.cam.n;
  g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  const first = Math.max(21, Math.floor(s.cam.x0 / 7) * 12), last = Math.min(108, Math.ceil((s.cam.x0 + s.cam.n) / 7) * 12);
  const paint = (m: number, black: boolean) => {
    const [x, kw] = keyBox(s.cam, W, m); if (x > W || x + kw < 0) return;
    const mk = s.marks.get(m), down = s.held.has(m), h = black ? kh * BLACK : kh, base = black ? T.keyB : T.keyW;
    g.fillStyle = base; g.beginPath(); g.roundRect(x + 0.5, 0, kw - 1, h - (down ? 0 : 1), [0, 0, Math.min(5, kw / 4), Math.min(5, kw / 4)]); g.fill();
    if (mk) {
      const pulse = s.calm || mk.kind !== 'target' ? 1 : 0.86 + 0.14 * Math.sin(s.now / 220);
      g.globalAlpha = mk.kind === 'ahead' ? 0.3 : mk.kind === 'hint' ? 0.45 : pulse; g.fillStyle = mk.color; g.fill(); g.globalAlpha = 1;
    }
    if (!black) { g.strokeStyle = T.keyLine; g.lineWidth = 1; g.stroke(); }
    if (down && !mk) { g.globalAlpha = 0.55; g.fillStyle = T.mark; g.fill(); g.globalAlpha = 1; }
    const isC = m % 12 === 0, name = !black && (s.labels === 'all' && w >= 15 ? (w < 34 ? sayPc(m) : sayNote(m)) : s.labels !== 'none' && isC ? sayNote(m) : '');
    if (mk?.label && !withHands) {
      g.fillStyle = mk.kind === 'ahead' ? (black ? '#fff' : T.keyInk) : T.onHand; g.font = `800 ${clamp(kw * 0.62, 10, 18)}px ${T.font}`;
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; if (mk.label.length > 1) g.font = `800 ${clamp(kw * 1.3 / mk.label.length, 9, 17)}px ${T.font}`; g.fillText(mk.label, x + kw / 2, h - kh * 0.07);
    } else if (name) {
      g.fillStyle = mk && mk.kind !== 'ahead' ? T.onHand : T.keyInk; g.font = `600 ${clamp(Math.min(w * 0.42, w * 1.45 / name.length), 8, 13)}px ${T.font}`;
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(name, x + kw / 2, kh - 5);
    }
  };
  for (let m = first; m <= last; m++) if (!isBlack(m)) paint(m, false);
  for (let m = first; m <= last; m++) if (isBlack(m)) paint(m, true);
  g.fillStyle = T.felt; // the felt strip where keys meet the case
  g.globalAlpha = 0.9; g.fillRect(0, 0, W, 4); g.globalAlpha = 1;
  if (!withHands) return;
  // ghosts first, so the real hands stay on top
  for (const h of s.hands) if (h.next && !h.dim) paintHand(g, h.next.pose, h.hand, s.cam, W, H, kh, 'ghost', 0.25 + 0.5 * h.next.near);
  for (const h of s.hands) paintHand(g, h.pose, h.hand, s.cam, W, H, kh, 'solid', h.dim ? 0.25 : 1);
  for (const h of s.hands) if (h.next && !h.dim) paintArrow(g, h, s, W, kh);
}

// ---------- hands ----------
type Pt = [number, number];
const TIP_W = [0.86, 0.72, 0.66, 0.7, 0.8], TIP_B = [0.55, 0.45, 0.41, 0.44, 0.5];      // fingertip height on white / black keys, share of the key
let layer: HTMLCanvasElement | null = null;

function handShape(pose: Pose, hand: Hand, cam: Cam, W: number, H: number, kh: number) {
  const dir = hand === 'R' ? 1 : -1, w = W / cam.n, up = pose.lift * kh * 0.1, cx = px(cam, W, pose.x);
  const tips = pose.tips.map((t, i): Pt => [px(cam, W, t.x), kh * (TIP_W[i] + (TIP_B[i] - TIP_W[i]) * t.b) + (t.down ? 0 : kh * 0.05) - up + (i === 0 ? pose.under * kh * 0.08 : 0)]);
  const kn = (f: number, y: number): Pt => [cx + (f - 3.15) * dir * w * 0.86, kh * y - up];
  const knuckles: Pt[] = [[cx - dir * w * 1.35, Math.min(H * 0.97, kh * 1.3) - up], kn(2, 1.13), kn(3, 1.09), kn(4, 1.12), kn(5, 1.19)];
  const wrist: Pt[] = [[cx + dir * w * 1.05, H + 8], [cx - dir * w * 0.95, H + 8]];
  return { tips, knuckles, wrist, thick: clamp(w * 0.6, 7, kh * 0.2), dir, w };
}
function finger(g: CanvasRenderingContext2D, a: Pt, b: Pt, bow: number) {
  g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2 + bow, a[1] + (b[1] - a[1]) * 0.55, ...b); g.stroke();
}
function paintHand(out: CanvasRenderingContext2D, pose: Pose, hand: Hand, cam: Cam, W: number, H: number, kh: number, style: 'solid' | 'ghost', alpha: number) {
  const s = handShape(pose, hand, cam, W, H, kh), color = handColor(hand), dpr = out.getTransform().a;
  layer ??= document.createElement('canvas');
  if (layer.width !== out.canvas.width || layer.height !== out.canvas.height) { layer.width = out.canvas.width; layer.height = out.canvas.height; }
  const g = layer.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const palm = () => { g.beginPath(); g.moveTo(...s.knuckles[1]); g.lineTo(...s.knuckles[2]); g.lineTo(...s.knuckles[3]); g.lineTo(...s.knuckles[4]); g.lineTo(...s.wrist[0]); g.lineTo(...s.wrist[1]); g.lineTo(...s.knuckles[0]); g.closePath(); };
  const body = (extra: number, col: string) => {
    g.strokeStyle = g.fillStyle = col; g.lineWidth = s.thick * 0.9 + extra; palm(); g.fill(); g.stroke();
    for (let i = 1; i < 5; i++) { g.lineWidth = s.thick * (i === 4 ? 0.86 : 1) + extra; finger(g, s.knuckles[i], s.tips[i], (i - 2) * s.dir * s.w * 0.08); }
    for (let i = 1; i < 4; i++) {      // skin between the fingers: a round dip instead of a corner
      const at = (k: number, side: number): Pt => { const a = s.knuckles[k], b = s.tips[k]; return [a[0] + (b[0] - a[0]) * 0.55 + side * s.dir * s.thick * 0.42, a[1] + (b[1] - a[1]) * 0.55]; };
      const a = at(i, 1), b = at(i + 1, -1), k0 = s.knuckles[i], k1 = s.knuckles[i + 1];
      g.lineWidth = Math.max(0.01, extra); g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((k0[0] + k1[0]) / 2, (k0[1] + k1[1]) / 2 - s.thick * 0.1, ...b); g.lineTo(...k1); g.lineTo(...k0); g.closePath(); g.fill(); g.stroke();
    }
  };
  const thumb = (extra: number, col: string) => { g.strokeStyle = col; g.lineWidth = s.thick * 1.12 + extra; finger(g, s.knuckles[0], s.tips[0], -s.dir * s.w * 0.35); };
  const skin = style === 'ghost' ? T.bg : T.surface;
  thumb(3, color); thumb(0, skin); body(3, color); body(0, skin);   // thumb below the palm, so it visibly passes under
  if (style === 'ghost') { // keep only the outline
    g.globalCompositeOperation = 'destination-out'; thumb(-0.5, '#000'); body(-0.5, '#000'); g.globalCompositeOperation = 'source-over';
  }
  out.save(); out.globalAlpha = style === 'ghost' ? alpha : alpha * 0.82; out.setTransform(1, 0, 0, 1, 0, 0); out.drawImage(layer, 0, 0); out.restore();
  // numbered fingertips: filled = play now
  const r = clamp(s.w * 0.36, 6.5, kh * 0.11);
  const order = pose.under > 0.1 ? [0, 1, 2, 3, 4] : [1, 2, 3, 4, 0];
  for (const i of order) {
    const t = pose.tips[i], [x, y] = s.tips[i];
    if (style === 'ghost' && !t.down) continue;
    out.globalAlpha = style === 'ghost' ? alpha : t.down ? alpha : alpha * 0.75;
    if (t.down) { out.fillStyle = style === 'ghost' ? T.bg : color; out.beginPath(); out.arc(x, y, r, 0, 7); out.fill(); if (style === 'ghost') { out.strokeStyle = color; out.lineWidth = 1.5; out.stroke(); } }
    out.fillStyle = t.down && style === 'solid' ? T.onHand : color; out.font = `800 ${r * 1.35}px ${T.font}`; out.textAlign = 'center'; out.textBaseline = 'middle';
    out.fillText(String(i + 1), x, y + r * 0.07);
  }
  out.globalAlpha = 1;
}
function paintArrow(g: CanvasRenderingContext2D, h: HandView, s: KeysScene, W: number, kh: number) {
  const { move, pose, near } = h.next!, color = handColor(h.hand), crossing = move.kind === 'under' || move.kind === 'over', f = move.to.f - 1;
  const from = crossing ? px(s.cam, W, h.pose.tips[f].x) : px(s.cam, W, h.pose.x), to = crossing ? px(s.cam, W, keyX(move.to.midi)) : px(s.cam, W, pose.x);
  const y = kh * (move.kind === 'under' ? 1.0 : 0.3), bend = move.kind === 'under' ? kh * 0.16 : -kh * 0.2;
  g.globalAlpha = 0.35 + 0.65 * near;
  if (Math.abs(to - from) > 6) {
    const cx = (from + to) / 2, cy = y + bend, ang = Math.atan2(y - cy, to - cx), a = 9;
    g.lineCap = 'round'; g.beginPath(); g.moveTo(from, y); g.quadraticCurveTo(cx, cy, to, y);
    g.strokeStyle = T.surface; g.lineWidth = 7; g.stroke(); g.strokeStyle = color; g.lineWidth = 3.5; g.stroke();
    g.fillStyle = color; g.beginPath(); g.moveTo(to + Math.cos(ang) * 4, y + Math.sin(ang) * 4);
    g.lineTo(to - a * Math.cos(ang - 0.5), y - a * Math.sin(ang - 0.5)); g.lineTo(to - a * Math.cos(ang + 0.5), y - a * Math.sin(ang + 0.5)); g.fill();
  }
  pill(g, describeMove(move), (from + to) / 2, move.kind === 'under' ? kh * 0.93 : kh * 0.12, W, color, T.onHand, clamp(W / 60, 11, 14));
  g.globalAlpha = 1;
}
/** Which key is at this point of the canvas. */
export function keyAt(cv: HTMLCanvasElement, cam: Cam, withHands: boolean, x: number, y: number): number | null {
  const W = cv.clientWidth, kh = cv.clientHeight * keyShare(withHands), u = cam.x0 + x / W * cam.n;
  if (y > kh) return null;
  const oct = Math.floor(u / 7) * 12;
  if (y < kh * BLACK) for (const pc of [1, 3, 6, 8, 10]) for (const o of [oct - 12, oct, oct + 12]) if (Math.abs(keyX(o + pc) - u) <= 0.3) return o + pc;
  const m = oct + [0, 2, 4, 5, 7, 9, 11][Math.floor(((u % 7) + 7) % 7)];
  return m >= 21 && m <= 108 ? m : null;
}
export { rr };
