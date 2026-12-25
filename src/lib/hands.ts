// Where each hand is, when it moves, and how. Built from the fingering, used by the hand drawing,
// the position ribbon in the falling notes, and the "practise the moves" list.
//
// Positions are in white-key widths (see keyX). Left-hand maths is mirrored (u = -x), so for both
// hands "up" means toward the little finger and finger f naturally sits at centre + (f - 3).
import { GROUP, isBlack, keyX, lb, type Hand } from './util';
import type { Note, Score } from './score';

export interface Tip { x: number; b: number; w: number; down: boolean } // one fingertip; b = 1 on a black key, 0 on a white; w = 1 aiming at its key, 0 relaxed
export interface Pose { x: number; tips: Tip[]; lift: number; under: number } // x = hand centre; tips[0] = thumb
export interface Frame { t: number; end: number; notes: Note[]; seg: number; pose: Pose }
/** A stretch of music the hand plays without travelling. */
export interface Seg { x: number; t0: number; end: number; first: number; last: number; pose: Pose }
export type MoveKind = 'under' | 'over' | 'shift' | 'jump';
export interface Move {
  hand: Hand; seg: number;          // seg = index of the segment moved INTO
  t: number; leave: number;         // arrival, and when the old position is released
  keys: number;                     // signed distance in white keys, + = to the right
  kind: MoveKind; from: Note; to: Note;
  hard: number;                     // how demanding: distance against the time available
}
export interface HandPlan { hand: Hand; frames: Frame[]; segs: Seg[]; moves: Move[] }

const IN = 0.85;                       // how far a finger may sit off its natural key, toward the hand
const OUT = [0, 1.9, 1, 0.85, 1, 1.4]; // ... and away from it (thumb and little finger open wide)

type Win = [number, number];           // allowed hand centres
function windowOf(u: number, f: number): Win {
  const c = u - (f - 3); // centre that puts finger f naturally on u
  if (f === 1) return [c - IN, c + OUT[1]];
  if (f === 5) return [c - OUT[5], c + IN];
  return [c - OUT[f], c + OUT[f]];
}

export function planHand(sc: Score, hand: Hand): HandPlan {
  const dir = hand === 'R' ? 1 : -1;
  const ns = sc.notes.filter(n => n.hand === hand && n.f > 0);
  // onset groups, with earlier notes still held
  const groups: { t: number; end: number; notes: Note[]; held: Note[] }[] = [];
  let sounding: Note[] = [];
  for (let i = 0; i < ns.length;) {
    let j = i; while (j < ns.length && ns[j].t - ns[i].t <= GROUP) j++;
    const notes = ns.slice(i, j), t = ns[i].t;
    const taken = new Set(notes.map(n => n.f));
    const held = sounding.filter(n => n.t + n.d > t + 0.08 && !taken.has(n.f));
    sounding = held.concat(notes);
    groups.push({ t, end: Math.max(...notes.map(n => n.t + n.d)), notes, held });
    i = j;
  }
  // cut into positions: extend the current one as long as a single hand centre suits every note in it
  const segs: { win: Win; want: number[]; first: number; last: number; at: Map<number, number> }[] = [];
  groups.forEach((g, i) => {
    let win: Win = [-Infinity, Infinity]; const want: number[] = [];
    const all = g.notes.concat(g.held).map(n => ({ f: n.f, u: keyX(n.midi) * dir }));
    all.forEach(({ f, u }) => { const w = windowOf(u, f); win = [Math.max(win[0], w[0]), Math.min(win[1], w[1])]; want.push(u - (f - 3)); });
    if (win[0] > win[1]) { const m = (Math.min(...want) + Math.max(...want)) / 2; win = [m - 0.3, m + 0.3]; } // a stretch: centre between its ends
    const cur = segs[segs.length - 1];
    const joins = cur && Math.max(cur.win[0], win[0]) <= Math.min(cur.win[1], win[1]) && all.every(({ f, u }) => {
      for (const [f2, u2] of cur.at) {
        if (f2 === f ? Math.abs(u - u2) >= 1 : (u - u2) * (f - f2) <= 0) return false; // same finger on another key, or fingers crossed
      }
      return true;
    });
    if (joins) {
      cur.win = [Math.max(cur.win[0], win[0]), Math.min(cur.win[1], win[1])]; cur.want.push(...want); cur.last = i;
      all.forEach(({ f, u }) => cur.at.set(f, u));
    } else segs.push({ win, want, first: i, last: i, at: new Map(all.map(({ f, u }) => [f, u])) });
  });
  const frames: Frame[] = [], outSegs: Seg[] = [], moves: Move[] = [];
  segs.forEach((s, si) => {
    const sorted = s.want.sort((a, b) => a - b), med = sorted[sorted.length >> 1];
    const c = Math.max(s.win[0], Math.min(s.win[1], med)) * dir;
    let end = 0;
    for (let i = s.first; i <= s.last; i++) {
      const g = groups[i];
      frames.push({ t: g.t, end: g.end, notes: g.notes, seg: si, pose: poseFor(c, dir, g.notes, g.held) });
      end = Math.max(end, g.end);
    }
    const next = segs[si + 1] ? groups[segs[si + 1].first].t : Infinity;
    const allNotes = [...s.at].map(([f, u]) => ({ f, midi: 0, x: u * dir }));
    outSegs.push({ x: c, t0: groups[s.first].t, end: Math.min(end, next), first: s.first, last: s.last, pose: poseAt(c, dir, allNotes, []) });
    if (si > 0) {
      const prev = outSegs[si - 1], a = groups[s.first - 1], b = groups[s.first];
      const from = outer(a.notes, b.notes, dir), to = outer(b.notes, a.notes, dir);
      const keys = Math.round(c - prev.x), up = (keyX(to.midi) - keyX(from.midi)) * dir;
      const kind: MoveKind = Math.abs(keys) >= 7 ? 'jump'
        : up > 0 && to.f === 1 && from.f > 1 && from.f < 5 && up <= 3 ? 'under'
        : up < 0 && from.f === 1 && to.f > 1 && to.f < 5 && up >= -3 ? 'over' : 'shift';
      const leave = Math.max(prev.t0, Math.min(prev.end, b.t)), room = Math.max(0.08, b.t - a.t);
      moves.push({ hand, seg: si, t: b.t, leave, keys, kind, from, to, hard: (Math.abs(c - prev.x) + (kind === 'under' || kind === 'over' ? 1.5 : 0)) / room });
    }
  });
  return { hand, frames, segs: outSegs, moves: moves.filter(m => Math.abs(m.keys) >= 1 || m.kind === 'under' || m.kind === 'over') };
}
/** The note of a that is nearest to group b: the one the eye should follow. */
function outer(a: Note[], b: Note[], dir: number): Note {
  const cb = b.reduce((s, n) => s + keyX(n.midi), 0) / b.length;
  return a.reduce((x, y) => (Math.abs(keyX(y.midi) - cb) < Math.abs(keyX(x.midi) - cb) - 1e-9 ? y : x), dir > 0 ? a[a.length - 1] : a[0]);
}

const poseFor = (c: number, dir: number, down: Note[], held: Note[]) =>
  poseAt(c, dir, down.map(n => ({ f: n.f, midi: n.midi, x: keyX(n.midi) })), held.map(n => ({ f: n.f, midi: n.midi, x: keyX(n.midi) })));

/** Fingertips for a hand centred at c with some fingers fixed on keys. Free fingers rest on the white keys between. */
function poseAt(c: number, dir: number, down: { f: number; midi: number; x: number }[], held: { f: number; midi: number; x: number }[]): Pose {
  const u: number[] = [0, 0, 0, 0, 0], fixed: boolean[] = [false, false, false, false, false], black = u.map(() => false);
  const cu = c * dir;
  for (let f = 1; f <= 5; f++) u[f - 1] = cu + (f - 3);
  for (const n of [...held, ...down]) { u[n.f - 1] = n.x * dir; fixed[n.f - 1] = true; black[n.f - 1] = n.midi ? isBlack(n.midi) : !Number.isInteger(n.x + 0.5); }
  // free fingers: spread evenly between fixed neighbours, else keep their distance
  for (let i = 0; i < 5; i++) if (!fixed[i]) {
    let a = i - 1; while (a >= 0 && !fixed[a]) a--;
    let b = i + 1; while (b < 5 && !fixed[b]) b++;
    if (a >= 0 && b < 5 && u[b] > u[a]) u[i] = u[a] + (u[b] - u[a]) * (i - a) / (b - a);
    else if (a >= 0) u[i] = Math.max(u[i], u[a] + 0.8 * (i - a));
    else if (b < 5) u[i] = Math.min(u[i], u[b] - 0.8 * (b - i));
  }
  return { x: c, lift: 0, under: 0, tips: u.map((v, i) => ({ x: v * dir, b: black[i] ? 1 : 0, w: fixed[i] ? 1 : 0, down: fixed[i] })) };
}

const ease = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** The hand at time t: resting in a position, or on its way to the next one. */
export function poseAtTime(plan: HandPlan, t: number): Pose | null {
  const fr = plan.frames; if (!fr.length) return null;
  const i = lb(fr, t + 1e-6, f => f.t) - 1;
  if (i < 0) return { ...fr[0].pose, tips: fr[0].pose.tips.map(p => ({ ...p, down: false })) };
  const a = fr[i], b = fr[i + 1], sounding = t < a.end;
  if (!b) return sounding ? a.pose : { ...a.pose, tips: a.pose.tips.map(p => ({ ...p, down: false })) };
  const moving = a.seg !== b.seg, dist = Math.abs(b.pose.x - a.pose.x);
  // start travelling once the keys are released, or early enough to arrive in time
  const need = Math.min((b.t - a.t) * 0.85, 0.14 + 0.05 * dist);
  const start = Math.max(a.t + 0.04, Math.min(Math.max(a.end, a.t), b.t - need));
  const p = ease((t - start) / Math.max(0.03, b.t - start));
  const mv = moving ? plan.moves.find(m => m.seg === b.seg) : undefined;
  // passing the thumb: it sets off while the other fingers still play
  const lead = mv?.kind === 'under' ? ease((t - a.t) / Math.max(0.05, (b.t - a.t) * 0.8)) : p;
  const settled = p >= 1;
  return {
    x: mix(a.pose.x, b.pose.x, p),
    lift: moving ? Math.sin(Math.PI * p) * Math.min(1, dist / 5) : 0,
    under: mv?.kind === 'under' ? Math.sin(Math.PI * Math.min(1, lead)) : 0,
    tips: a.pose.tips.map((s, k) => {
      const e = b.pose.tips[k], q = k === 0 ? lead : p;
      return { x: mix(s.x, e.x, q), b: mix(s.b, e.b, q), w: mix(s.w, e.w, q), down: settled ? false : s.down && sounding && q < 0.05 };
    }),
  };
}
/** Next change of position after time t, if it is near enough to matter. */
export function nextMove(plan: HandPlan, t: number): Move | null {
  return plan.moves[lb(plan.moves, t + 1e-3, m => m.t)] ?? null;
}
export function describeMove(m: Move): string {
  const n = Math.abs(m.keys), way = m.keys > 0 ? 'right' : 'left', by = `${n} ${n === 1 ? 'key' : 'keys'} ${way}`;
  if (m.kind === 'under') return `Thumb under finger ${m.from.f}`;
  if (m.kind === 'over') return `Finger ${m.to.f} over thumb`;
  if (m.kind === 'jump') return `Jump ${n >= 7 && n % 7 === 0 ? (n === 7 ? 'an octave' : n / 7 + ' octaves') + ' ' + way : by}`;
  return `Shift ${by}`;
}
