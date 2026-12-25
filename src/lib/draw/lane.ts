// Falling notes above the keyboard, with a ribbon per hand that shows where the hand sits and when it moves.
import { describeMove, type HandPlan } from '../hands';
import { player } from '../player.svelte';
import { prefs } from '../store.svelte';
import { barAt, type Note } from '../score';
import { sayPc } from '../names.svelte';
import { byT, byT0, clamp, isBlack, keyX, lb, type Hand } from '../util';
import { keyBox, px, type Cam } from './keys';
import { calm, energy, ringing } from '../glow';
import { handColor, pill, prep, rr, T } from './theme';

let PPS = 150;                         // pixels per second of music, less on a low screen
let boxes: [Note, number, number, number, number][] = [];
/** The falling note at this point of the screen. */
export function noteAt(cv: HTMLCanvasElement, x: number, y: number): Note | null {
  const r = cv.getBoundingClientRect(), u = x - r.left, v = y - r.top; let best: Note | null = null, d = 14;      // near misses count: fingers are wide
  for (const [n, a, b, w, h] of boxes) { const e = Math.max(a - u, u - a - w, b - v, v - b - h, 0); if (e < d) { d = e; best = n; } }
  return best;
}
const SP = 58, BH = 46;                // free mode: row spacing and block height

// light that flies up from a key when it was the right one
interface Spark { x: number; y: number; vx: number; vy: number; born: number; r: number; color: string }
let sparks: Spark[] = [], lastFrame = 0; const lit = new Map<number, number>();
function drawSparks(g: CanvasRenderingContext2D, cam: Cam, W: number, H: number) {
  const now = performance.now(), dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
  for (const [m, f] of player.flashes) {
    if (f.kind !== 'good' || lit.get(m) === f.until) continue; lit.set(m, f.until);
    const x = px(cam, W, keyX(m)), hand = player.current().find(n => n.midi === m)?.hand ?? (keyX(m) < cam.x0 + cam.n / 2 ? 'L' : 'R');
    for (let i = 0; i < 14; i++) sparks.push({ x: x + (Math.random() - 0.5) * 18, y: H - 2, vx: (Math.random() - 0.5) * 190, vy: -90 - Math.random() * 230, born: now, r: 1.5 + Math.random() * 2.5, color: [handColor(hand), T.glow, T.mark][i % 3] });
  }
  sparks = sparks.filter(s => now - s.born < 750).slice(-240);
  for (const s of sparks) {
    s.vy += 330 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    g.globalAlpha = 1 - (now - s.born) / 750; g.fillStyle = s.color; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

// dust in the stage light: fixed random places, moved only by time
const DUST = Array.from({ length: 44 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.5, s: 0.012 + Math.random() * 0.03, p: Math.random() * 7 }));
/** Purple stage light behind the notes. Each sounding key throws a beam up and a ripple out. */
function drawLight(g: CanvasRenderingContext2D, cam: Cam, W: number, H: number) {
  const now = performance.now(), off = calm(), e = off ? 0 : energy(now), top = H * (0.4 - 0.4 * e);
  const wash = g.createLinearGradient(0, top, 0, H); wash.addColorStop(0, 'rgb(130 60 240 / 0)'); wash.addColorStop(1, `rgb(130 60 240 / ${0.22 + 0.24 * e})`);
  g.fillStyle = wash; g.fillRect(0, top, W, H - top);
  if (off) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const s of ringing(now)) {
    const [kx, kw] = keyBox(cam, W, s.m), x = kx + kw / 2, fade = (1 - s.age) ** 2 * s.v; if (x < -60 || x > W + 60) continue;
    const w = kw * (0.9 + s.age * 0.9), h = H * (0.55 + 0.45 * s.age), beam = g.createLinearGradient(0, H, 0, H - h);
    beam.addColorStop(0, `rgb(168 96 255 / ${0.55 * fade})`); beam.addColorStop(1, 'rgb(120 50 240 / 0)');
    g.fillStyle = beam; g.beginPath(); g.moveTo(x - kw / 2, H); g.lineTo(x + kw / 2, H); g.lineTo(x + w, H - h); g.lineTo(x - w, H - h); g.closePath(); g.fill();
    g.lineWidth = 2; g.strokeStyle = `rgb(190 140 255 / ${0.6 * fade})`;
    for (const k of [1, 0.62]) { const r = (20 + s.age * 190) * k; g.beginPath(); g.ellipse(x, H, r, r * 0.42, 0, Math.PI, 2 * Math.PI); g.stroke(); }
  }
  g.fillStyle = T.glow;
  for (const d of DUST) {
    const y = 1 - ((d.y + now / 1000 * d.s) % 1), x = d.x + Math.sin(now / 2600 + d.p) * 0.012;
    g.globalAlpha = Math.min(1, (0.16 + 0.6 * e) * (0.6 + 0.4 * Math.sin(now / 700 + d.p)) * Math.min(1, y * 4)); g.beginPath(); g.arc(x * W, y * H, d.r * (1 + 0.7 * e), 0, 7); g.fill();
  }
  g.restore();
}

export function drawLane(cv: HTMLCanvasElement, cam: Cam) {
  const p = prep(cv), sc = player.score; if (!p || !sc) return;
  const { g, W, H } = p, free = player.mode === 'free', { pos, steps, startT, endT } = player;
  boxes = []; PPS = clamp(H / 2.3, 80, 150);
  g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  drawLight(g, cam, W, H);
  // octave guides
  g.strokeStyle = T.soft; g.lineWidth = 1;
  for (let o = Math.floor(cam.x0 / 7) * 7; o <= cam.x0 + cam.n; o += 7) for (const k of [0, 3]) {
    const x = Math.round(px(cam, W, o + k)) + 0.5; g.globalAlpha = k ? 0.5 : 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
  }
  g.globalAlpha = 1;
  // song time -> height above the keys
  const base = H - 14;
  const stepAt = (t: number) => { const i = lb(steps, t - 1e-6, byT); if (i <= 0) return 0; if (i >= steps.length) return steps.length - 1 + (t - steps[steps.length - 1].t); const a = steps[i - 1].t, b = steps[i].t; return i - 1 + (t - a) / (b - a || 1); };
  const yOf = free ? (t: number) => base - (stepAt(t) - player.fpos) * SP : (t: number) => H - (t - pos) * PPS;
  const tMin = free ? steps[Math.max(0, Math.floor(player.fpos) - 1)]?.t ?? 0 : pos;
  const tMax = free ? steps[Math.min(steps.length - 1, Math.ceil(player.fpos + H / SP) + 1)]?.t ?? 0 : pos + H / PPS;

  // bars and beats
  g.font = `600 11px ${T.font}`; g.textAlign = 'left'; g.textBaseline = 'bottom';
  if (!free) for (let i = lb(sc.beats, pos - 0.01, byT); i < sc.beats.length && sc.beats[i].t <= tMax; i++) {
    const y = Math.round(yOf(sc.beats[i].t)) + 0.5; g.strokeStyle = sc.beats[i].strong ? T.line : T.soft; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
  }
  g.fillStyle = T.muted;
  for (let i = Math.max(0, lb(sc.measures, tMin - 0.01, byT0)); i < sc.measures.length && sc.measures[i].t0 <= tMax; i++) g.fillText(String(i + 1), 5, yOf(sc.measures[i].t0) + (free ? 8 : -3));

  if (prefs.ribbon) for (const h of ['L', 'R'] as Hand[]) {
    const plan = player.plans[h]; if (!plan || (player.handPick !== 'both' && h !== player.handPick)) continue;
    ribbon(g, plan, cam, W, H, yOf, tMin, tMax);
  }
  // practice range
  for (const [t, label] of [[startT, 'Start'], [endT, 'End']] as [number, string][]) {
    if (free) break;
    const y = yOf(t); if (y < -2 || y > H + 2) continue;
    g.strokeStyle = T.mark; g.lineWidth = 2; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = T.ink; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.font = `700 12px ${T.font}`; g.fillText(label, W - 6, y - 3);
  }
  // notes
  const cur = new Set(player.running || free || player.mode !== 'demo' ? player.current() : []);
  const block = (n: Note, y0: number, h: number, alpha: number, now: boolean) => {
    const [kx, kw] = keyBox(cam, W, n.midi), x = kx + 1, w = Math.max(4, kw - 2);
    if (x > W || x + w < 0) return; if (player.role(n) === 'play') boxes.push([n, x, y0, w, h]);
    g.globalAlpha = alpha; g.fillStyle = n.state === 2 ? T.muted : n.state === 1 && player.mode !== 'demo' ? T.ok : handColor(n.hand);
    if (now && !prefs.calm) { g.shadowColor = handColor(n.hand); g.shadowBlur = 12; }
    rr(g, x, y0, w, h - 1.5, Math.min(7, w * 0.3)); g.fill(); g.shadowBlur = 0;
    if (isBlack(n.midi)) { g.globalAlpha = alpha * 0.25; g.fillStyle = '#000'; g.fill(); }
    if (now) { g.globalAlpha = 1; g.strokeStyle = T.ink; g.lineWidth = 2.5; rr(g, x, y0, w, h - 1.5, Math.min(7, w * 0.3)); g.stroke(); }
    if (prefs.noteText !== 'none' && w >= 11 && h >= 14) {
      const text = prefs.noteText === 'names' ? sayPc(n.midi) : String(n.f || '');
      g.globalAlpha = Math.min(1, alpha + 0.25); g.fillStyle = T.onHand; g.font = `800 ${clamp(text.length > 1 ? w * 1.4 / text.length : w * 0.62, 8, 17)}px ${T.font}`;
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(text, x + w / 2, Math.min(y0 + h, H) - 6);
    }
  };
  if (free) {
    const a = Math.max(player.startPtr, Math.floor(player.fpos) - 1), b = Math.min(player.endPtr - 1, Math.ceil(player.fpos + H / SP) + 1);
    for (let i = a; i <= b; i++) {
      const y = base - (i - player.fpos) * SP;
      if (y < -BH || y > H + BH) continue;
      steps[i].notes.forEach(n => block(n, y - BH, BH, i < player.ptr ? 0.3 : i === player.ptr ? 1 : Math.max(0.4, 0.95 - (i - player.ptr) * 0.09), i === player.ptr));
    }
  } else for (let i = lb(sc.notes, pos - sc.maxD - 0.01, byT); i < sc.notes.length && sc.notes[i].t <= tMax; i++) {
    const n = sc.notes[i], rl = player.role(n); if (rl === 'hide') continue;
    const y1 = yOf(n.t), h = Math.max(n.d * PPS, 12); if (y1 - h > H || y1 < 0) continue;
    const inside = n.t >= startT - 1e-3 && n.t < endT - 1e-3;
    block(n, y1 - h, h, rl !== 'play' ? 0.3 : !inside ? 0.25 : n.state ? 0.55 : 1, cur.has(n));
  }
  g.globalAlpha = 1; if (!prefs.calm) drawSparks(g, cam, W, H);
  if (player.running && pos < startT - 0.02 && player.lead > 1.05) {                  // count-in, in beats
    const b = sc.beats.length > 1 ? sc.beats[1].t - sc.beats[0].t : 0.6, n = Math.round(player.lead / b), k = clamp(n - Math.ceil((startT - pos) / b) + 1, 1, n);
    g.fillStyle = T.ink; g.font = `800 ${Math.min(110, H * 0.34)}px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(k), W / 2, H / 2);
  }
}

/** Band under the notes: the five keys the hand covers, sliding across when the hand has to move. */
function ribbon(g: CanvasRenderingContext2D, plan: HandPlan, cam: Cam, W: number, H: number, yOf: (t: number) => number, tMin: number, tMax: number) {
  const col = handColor(plan.hand), segs = plan.segs;
  let i = lb(segs, tMin, s => s.t0) - 1; if (i < 0) i = 0;
  const edges = (s: typeof segs[number]): [number, number] => {
    const xs = s.pose.tips.map(t => t.x); return [px(cam, W, Math.min(...xs) - 0.55), px(cam, W, Math.max(...xs) + 0.55)];
  };
  const left: [number, number][] = [], right: [number, number][] = [];
  const from = i;
  for (; i < segs.length && segs[i].t0 <= tMax; i++) {
    const s = segs[i], [a, b] = edges(s), y0 = yOf(s.t0), y1 = Math.min(y0 - 4, yOf(Math.max(s.end, s.t0 + 0.05)));
    left.push([a, y0], [a, y1]); right.push([b, y0], [b, y1]);
  }
  if (!left.length) return;
  const path = (pts: [number, number][], move: boolean) => pts.forEach(([x, y], k) => {
    if (!k) { if (move) g.moveTo(x, y); else g.lineTo(x, y); return; }
    const [qx, qy] = pts[k - 1]; if (qx === x) g.lineTo(x, y); else g.bezierCurveTo(qx, (qy + y) / 2, x, (qy + y) / 2, x, y);   // travel: a smooth slide
  });
  g.beginPath(); path(left, true);
  const rev = right.slice().reverse(); path(rev, false); g.closePath();
  g.globalAlpha = 0.08; g.fillStyle = col; g.fill();
  g.globalAlpha = 0.2; g.strokeStyle = col; g.lineWidth = 1;
  g.beginPath(); path(left, true); g.stroke(); g.beginPath(); path(right, true); g.stroke();
  g.globalAlpha = 1;
  // name the bigger moves next to the ribbon
  if (W >= 560) for (const m of plan.moves) {
    if (m.seg <= from || m.t > tMax || (Math.abs(m.keys) < 3 && m.kind === 'shift')) continue;
    const y = yOf(m.t); if (y < 12 || y > H - 8) continue;
    const s = segs[m.seg], [a, b] = edges(s), side = plan.hand === 'R' ? b + 6 : a - 6;
    g.font = `700 12px ${T.font}`; const tw = g.measureText(describeMove(m)).width / 2 + 8;
    g.globalAlpha = 0.92; pill(g, describeMove(m), plan.hand === 'R' ? side + tw : side - tw, y - 10, W, T.surface, col, 12); g.globalAlpha = 1;
  }
}

/** The whole piece in one strip, with the practised bars, trouble spots and the playhead. */
export function drawOverview(cv: HTMLCanvasElement, trouble: Record<string, number>) {
  const p = prep(cv), sc = player.score; if (!p || !sc) return;
  const { g, W, H } = p, X = (t: number) => t / sc.end * W, span = Math.max(12, sc.hi - sc.lo + 1), rh = Math.max(1.5, (H - 12) / span);
  g.clearRect(0, 0, W, H);
  g.fillStyle = T.soft; rr(g, 0, 0, W, H, 6); g.fill();
  const x0 = X(player.startT), x1 = X(player.endT);
  g.fillStyle = T.surface; g.fillRect(x0, 0, x1 - x0, H);
  for (const [bar, e] of Object.entries(trouble)) { const m = sc.measures[+bar]; if (m) { g.globalAlpha = clamp(e / 3, 0.18, 0.6); g.fillStyle = T.bad; g.fillRect(X(m.t0), 0, X(m.t1) - X(m.t0), H); } }
  for (const n of sc.notes) {
    const rl = player.role(n); if (rl === 'hide') continue;
    g.globalAlpha = (rl === 'play' ? 0.9 : 0.3) * (n.t >= player.startT - 1e-3 && n.t < player.endT ? 1 : 0.35); g.fillStyle = handColor(n.hand);
    g.fillRect(X(n.t), 6 + (sc.hi - n.midi) / span * (H - 12), Math.max(1.2, X(n.d)), rh);
  }
  g.globalAlpha = 1; g.fillStyle = T.ink;
  if (!player.wholeRange) { g.fillRect(x0, 0, 2, H); g.fillRect(x1 - 2, 0, 2, H); }
  const at = player.mode === 'free' ? player.handTime() : player.pos;
  g.fillRect(clamp(X(at), 0, W - 2), 0, 2, H);
}
export const barAtX = (cv: HTMLCanvasElement, x: number) => barAt(player.score!, x / cv.clientWidth * player.score!.end);
export const spanOf = (n: Note[]) => n.reduce<[number, number]>((a, x) => [Math.min(a[0], keyX(x.midi)), Math.max(a[1], keyX(x.midi))], [Infinity, -Infinity]);
