// The practice engine: position in the piece, waiting / timing / grading, loops. Drawing reads the plain
// fields every frame; the page reads the $state ones, which change only when there is something to show.
import { click, ctx, tone, touch } from './audio';
import { fingerAll } from './fingering';
import { planHand, type HandPlan } from './hands';
import { input, type Source } from './input.svelte';
import { barAt, resolveHands, simplify, unpack, pack, type Level, type Note, type Score, type TrackHand, type TrackMode } from './score';
import { prefs } from './store.svelte';
import { byT, clamp, GROUP, lb, type Hand } from './util';

export type Mode = 'wait' | 'free' | 'along' | 'demo';
export interface Step { t: number; notes: Note[] }
export type Role = 'play' | 'show' | 'hide' | 'backing';
export interface Result {
  mode: Mode; hit: number; total: number; wrong: number; acc: number; stars: number; speed: number;
  avgMs: number; biasMs: number;        // timing: average size, and average sign (minus = early)
  errs: Record<number, number>;         // bar index -> how much went wrong
  whole: boolean; loop: number;
}
const WIN = 0.35;                       // a note may be this early or late, in real seconds
const LOOK = 0.09;                      // sounds are scheduled this far ahead, so they stay steady

class Player {
  score = $state.raw<Score | null>(null);
  songId = $state('');
  mode = $state<Mode>('wait');
  running = $state(false);
  speed = $state(1);
  rangeA = $state(0); rangeB = $state(0);
  loop = $state(false); metro = $state(false); ramp = $state(false);
  handPick = $state<Hand | 'both'>('both');
  otherPick = $state<Exclude<Role, 'play'>>('show');
  octShift = $state(0);
  level = $state<Level>('full');
  bar = $state(0); stepNo = $state(0); stepCount = $state(0); loops = $state(0);
  waiting = $state(false);
  feedback = $state.raw<{ text: string; kind: 'good' | 'early' | 'late' | 'bad' | 'info' } | null>(null);
  result = $state.raw<Result | null>(null);
  /** Bumped when notes, hands or fingers change, so cached drawings are rebuilt. */
  version = $state(0);
  onFinish: ((r: Result) => void) | null = null;

  steps: Step[] = []; ptr = 0; startPtr = 0; endPtr = 0;
  pos = 0; startT = 0; endT = 1; lead = 2;
  fpos = 0;                             // free mode: animated step number
  plans: Record<Hand, HandPlan | null> = { L: null, R: null };
  flashes = new Map<number, { kind: 'good' | 'bad'; until: number }>();

  private full: Score | null = null;
  private consumed = new Set<number>();
  private beatPtr = 0; private demoPtr = 0; private countIn = 0;
  private lastTs = 0; private seeked = false; private freeDone = false;
  private hits = 0; private misses = 0; private wrong = 0; private dirty = false; private clean = 0;
  private dts: number[] = []; private errs: Record<number, number> = {};
  private waitSince = 0; private skipped = false;

  constructor() {
    input.onPress((m, src) => this.pressed(m, src));
    input.onTick(() => { for (const k of this.consumed) if (!this.isDown(k)) this.consumed.delete(k); this.match(); });
  }
  private K = (m: number) => (prefs.anyOct ? m % 12 : m);
  private isDown(k: number) { for (const m of input.active) if (this.K(m) === k) return true; return false; }
  private beatLen() { const b = this.score!.beats; return b.length > 1 ? b[1].t - b[0].t : 0.6; }

  // ---------- loading ----------
  /** sc must already have hands and fingers (fingerAll). */
  load(sc: Score, songId = '') {
    this.running = false; input.deaf = false;
    this.full = sc; this.songId = songId; this.level = 'full'; this.octShift = 0; this.loops = 0; this.result = null; this.onFinish = null;
    this.handPick = 'both'; this.speed = 1; this.loop = false; this.ramp = false;
    this.use(sc);
  }
  unload() { this.setRunning(false); this.score = null; this.full = null; this.steps = []; this.onFinish = null; this.result = null; }
  private use(sc: Score) {
    this.score = sc; this.rangeA = 0; this.rangeB = sc.measures.length - 1;
    this.refresh();
  }
  /** Notes, hands or roles changed: work out steps and hand positions again. */
  refresh() {
    const sc = this.score; if (!sc) return;
    this.plans = { L: planHand(sc, 'L'), R: planHand(sc, 'R') };
    this.steps = [];
    for (const n of sc.notes) {
      if (this.role(n) !== 'play') continue;
      const cur = this.steps[this.steps.length - 1];
      if (cur && n.t - cur.t <= GROUP) cur.notes.push(n); else this.steps.push({ t: n.t, notes: [n] });
    }
    input.setRange(sc.lo - 7, sc.hi + 7);
    this.version++; this.reset();
  }
  /** play = you must play it, show = dim, hide, backing = the app plays it */
  role(n: Note): Role {
    const tm = this.score!.tracks[n.tr].mode;
    if (tm === 'hide') return 'hide';
    if (this.handPick !== 'both' && n.hand !== this.handPick) return this.otherPick;
    return tm;
  }
  setHands(pick: Hand | 'both', other = this.otherPick) { this.keepPlace(() => { this.handPick = pick; this.otherPick = other; this.setRunning(false); this.refresh(); }); }
  /** Change something without losing the place in the music. */
  private keepPlace(change: () => void) {
    const s = this.ptr > this.startPtr && this.ptr < this.endPtr ? this.steps[this.ptr] : null, go = this.running && this.mode === 'wait';
    change(); if (s) this.seek(lb(this.steps, s.t - 1e-3, byT)); if (go && this.mode === 'wait') this.setRunning(true);
  }
  setLevel(l: Level) {
    if (!this.full) return;
    this.setRunning(false);
    const sc = simplify(this.full, l); if (l !== 'full') fingerAll(sc);
    const [a, b] = [this.rangeA, this.rangeB]; this.level = l; this.use(sc); this.setOctave(this.octShift); this.setRange(a, b);
  }
  setOctave(k: number) {
    const sc = this.score; if (!sc) return;
    this.octShift = clamp(k, -4, 4);
    sc.notes.forEach(n => {                       // notes that would leave the keyboard wrap by an octave
      let m = n.m0 + 12 * this.octShift; while (m < 21) m += 12; while (m > 108) m -= 12; n.midi = m;
    });
    sc.lo = Math.min(...sc.notes.map(n => n.midi)); sc.hi = Math.max(...sc.notes.map(n => n.midi));
    this.setRunning(false); this.refresh();
  }
  setTrack(i: number, hand: TrackHand, mode: TrackMode) {
    const sc = this.score; if (!sc) return;
    const t = sc.tracks[i]; if (t.hand !== hand) { t.hand = hand; t.auto = false; fingerAll(sc); }
    t.mode = mode; this.setRunning(false); this.refresh();
  }
  /** The staff-order setting changed: redo every guessed hand, keeping those from the file or picked by the user. */
  reguess() {
    if (!this.full) return;
    this.full.tracks.forEach(t => { if (t.auto) t.hand = undefined; });
    resolveHands(this.full); fingerAll(this.full); this.setLevel(this.level);
  }
  /** An independent copy, so practising cannot change a saved score. */
  copyBars(): Score | null { return this.score ? unpack(pack(this.score)) : null; }

  // ---------- range and position ----------
  setRange(a: number, b: number) {
    const last = this.score!.measures.length - 1;
    this.rangeA = clamp(Math.floor(a) || 0, 0, last); this.rangeB = clamp(Math.floor(b) || 0, this.rangeA, last);
    this.reset();
  }
  get wholeRange() { return !!this.score && this.rangeA === 0 && this.rangeB === this.score.measures.length - 1; }
  reset() {
    const sc = this.score; if (!sc) return;
    sc.notes.forEach(n => { n.state = 0; });
    this.hits = this.misses = this.wrong = this.clean = 0; this.dirty = false; this.dts = []; this.errs = {}; this.skipped = false;
    this.consumed.clear(); this.waiting = false; this.feedback = null; this.waitSince = 0;
    this.startT = sc.measures[this.rangeA].t0; this.endT = sc.measures[this.rangeB].t1;
    this.ptr = lb(this.steps, this.startT - 1e-3, byT); this.endPtr = lb(this.steps, this.endT - 1e-3, byT);
    this.startPtr = this.ptr; this.fpos = this.ptr; this.freeDone = false; this.seeked = false;
    const perBar = sc.beats.filter(b => b.t >= this.startT - 1e-3 && b.t < this.startT + (sc.measures[this.rangeA].t1 - this.startT) - 1e-3).length;
    this.lead = this.mode === 'along' || this.mode === 'demo' ? clamp(this.beatLen() * clamp(perBar, 2, 4), 1.2, 5) : 0.45;
    this.toPos(this.startT - this.lead); this.countIn = 0; this.sync();
  }
  private toPos(t: number) {
    this.pos = t; this.demoPtr = lb(this.score!.notes, t - 1e-3, byT); this.beatPtr = lb(this.score!.beats, Math.max(t, this.startT) - 1e-3, byT);
  }
  private sync() {
    const s = this.steps[Math.min(this.ptr, this.endPtr - 1)];
    this.bar = barAt(this.score!, this.mode === 'demo' || !s ? Math.max(this.pos, this.startT) : s.t);
    this.stepNo = this.ptr - this.startPtr; this.stepCount = this.endPtr - this.startPtr;
  }
  /** Jump to a note or chord by hand, playing or not. */
  seek(i: number) {
    if (this.endPtr <= this.startPtr) return;
    this.ptr = clamp(i, this.startPtr, this.endPtr - 1); this.skipped = true;
    this.score!.notes.forEach(n => { n.state = 0; });
    this.consumed.clear(); this.waiting = false; this.freeDone = false; this.seeked = !this.running; this.feedback = null; this.waitSince = 0;
    this.toPos(this.steps[this.ptr].t); this.fpos = this.ptr; this.sync();
  }
  private firstOf(m: number) { return lb(this.steps, this.score!.measures[m].t0 - 1e-3, byT); }
  seekNote(n: Note) {
    if (n.t < this.startT - 1e-3 || n.t >= this.endT - 1e-3) this.setRange(0, this.score!.measures.length - 1);
    const i = this.steps.findIndex(s => s.notes.includes(n)); if (i >= 0) { this.seek(i); if (!this.running) this.hearNext(); }
  }
  seekBar(m: number) {
    if (m < this.rangeA || m > this.rangeB) this.setRange(0, this.score!.measures.length - 1);
    this.seek(this.firstOf(m));
  }
  /** One press: repeat the bar you are in (or the chosen bars); again: carry on from here with the whole piece. */
  loopHere() {
    if (this.loop) { const b = this.bar; this.loop = false; if (!this.wholeRange) { this.setRange(0, this.score!.measures.length - 1); this.seek(this.firstOf(b)); } return; }
    const go = this.running && this.mode === 'wait'; this.loop = true; if (this.wholeRange) this.setRange(this.bar, this.bar); if (go) this.setRunning(true);
  }
  stepBar(dir: 1 | -1) {
    if (this.endPtr <= this.startPtr) return;
    const sc = this.score!, cur = barAt(sc, this.steps[Math.min(this.ptr, this.endPtr - 1)].t);
    if (dir > 0) { let i = this.ptr; while (i < this.endPtr - 1 && barAt(sc, this.steps[i].t) === cur) i++; this.seek(i); }
    else if (this.ptr > this.firstOf(cur)) this.seek(this.firstOf(cur));              // first back to the start of this bar
    else this.seek(this.ptr > this.startPtr ? this.firstOf(barAt(sc, this.steps[this.ptr - 1].t)) : this.startPtr);
  }

  // ---------- transport ----------
  setMode(m: Mode) { this.keepPlace(() => { this.setRunning(false); this.mode = m; this.result = null; if (this.score) this.reset(); }); }
  toggle() {
    if (!this.score) return;
    if (this.mode === 'free') { this.restart(); return; }
    if (!this.running) {
      this.result = null;
      if (this.pos >= this.endT - 1e-3 || this.ptr >= this.endPtr) this.reset();
      else if (this.seeked && this.mode !== 'wait') this.toPos(this.pos - 1);           // a short run-up after jumping
      this.seeked = false;
    }
    this.setRunning(!this.running);
  }
  restart() { this.setRunning(false); this.result = null; this.reset(); }
  setRunning(r: boolean) { this.running = r; if (r) ctx(); input.deaf = r && this.mode === 'demo'; }
  hearNext() { this.steps[this.ptr]?.notes.forEach(n => tone(n.midi, 0.9, touch(n))); }

  private finish() {
    const total = this.endPtr - this.startPtr, timed = this.mode === 'along';
    const acc = !total ? 1 : timed ? this.hits / (total + this.wrong * 0.5) : this.clean / total;
    // waiting mode cannot judge rhythm, so the third star needs a timed run
    const raw = acc >= 0.95 ? 3 : acc >= 0.8 ? 2 : acc >= 0.6 || !timed ? 1 : 0;
    const r: Result = {
      mode: this.mode, hit: timed ? this.hits : this.clean, total, wrong: this.wrong, acc, stars: Math.min(timed ? 3 : this.mode === 'wait' ? 2 : 1, raw), speed: this.speed,
      avgMs: this.dts.length ? Math.round(1000 * this.dts.reduce((a, b) => a + Math.abs(b), 0) / this.dts.length) : 0,
      biasMs: this.dts.length ? Math.round(1000 * this.dts.reduce((a, b) => a + b, 0) / this.dts.length) : 0,
      errs: this.errs, whole: this.wholeRange && !this.skipped && this.handPick === 'both' && this.level === 'full', loop: this.loops + 1,
    };
    if (this.mode !== 'demo') { this.result = r; this.onFinish?.(r); }
    if (this.loop) {
      this.loops++;
      if (this.ramp && this.mode !== 'demo') this.speed = clamp(+(this.speed + (acc >= 0.9 ? 0.05 : acc < 0.7 ? -0.05 : 0)).toFixed(2), 0.3, Math.max(1, this.speed));
      this.reset();
    } else { this.setRunning(false); this.pos = this.endT; this.freeDone = true; }
  }

  // ---------- matching ----------
  private fail(bar: number, w: number) { this.errs[bar] = (this.errs[bar] ?? 0) + w; }
  private pressed(m: number, src: Source) {
    this.consumed.delete(this.K(m));                                                   // a new press counts again
    const sc = this.score; if (!sc || this.mode === 'demo' || (this.mode !== 'free' && !this.running) || this.pos < this.startT - 0.6) return;
    const s = this.steps[this.ptr], k = this.K(m);
    if (s && src !== 'mic') {                                                          // the mic hears overtones: never count its notes as wrong
      const t = this.mode === 'along' ? this.pos : s.t, near = this.mode === 'along' ? 0.45 * this.speed : 0.12;
      let ok = false;
      for (let i = lb(sc.notes, t - near, byT); i < sc.notes.length && sc.notes[i].t <= t + near; i++) if (this.K(sc.notes[i].midi) === k) ok = true;
      if (!ok) { this.wrong++; this.dirty = true; this.fail(barAt(sc, s.t), 1); this.flashes.set(m, { kind: 'bad', until: performance.now() + 300 }); }
    }
    this.match();
  }
  private match() {
    if (!this.score || this.mode === 'demo' || (this.mode !== 'free' && !this.running)) return;
    for (let guard = 0; this.ptr < this.endPtr && guard < 8; guard++) {
      const s = this.steps[this.ptr], at = this.pos - input.latency * this.speed;
      if (this.mode === 'along') { if (s.t - at > WIN * this.speed) break; } else if (this.mode === 'wait' && s.t - this.pos > 0.5 * this.speed) break;
      if (!s.notes.every(n => this.isDown(this.K(n.midi)) && !this.consumed.has(this.K(n.midi)))) break;
      this.hit(s, at);
    }
  }
  private hit(s: Step, at: number) {
    const now = performance.now(), bar = barAt(this.score!, s.t);
    s.notes.forEach(n => { n.state = 1; this.consumed.add(this.K(n.midi)); this.flashes.set(n.midi, { kind: 'good', until: now + 300 }); });
    this.hits++; if (!this.dirty) this.clean++; this.dirty = false; this.ptr++;
    if (this.mode === 'along') {
      const d = (at - s.t) / this.speed, ms = Math.round(Math.abs(d) * 1000); this.dts.push(d);
      if (Math.abs(d) > 0.15) this.fail(bar, 0.4);
      this.feedback = Math.abs(d) < 0.08 ? { text: 'On time', kind: 'good' } : d < 0 ? { text: `${ms} ms early`, kind: 'early' } : { text: `${ms} ms late`, kind: 'late' };
    } else if (this.waitSince && now - this.waitSince > Math.max(1500, 1600 * this.beatLen() / this.speed)) this.fail(bar, 0.5);  // had to think here
    this.waitSince = 0; this.sync();
  }

  // ---------- every frame ----------
  frame(ts: number) {
    const dt = Math.min(0.1, (ts - this.lastTs) / 1000); this.lastTs = ts;
    const sc = this.score; if (!sc) return;
    if (this.mode === 'free') {
      this.fpos = prefs.calm ? this.ptr : this.fpos + (this.ptr - this.fpos) * Math.min(1, dt * 9);
      if (this.ptr >= this.endPtr && this.endPtr > this.startPtr && !this.freeDone) this.finish();
      return;
    }
    if (!this.running) return;
    let np = this.pos + dt * this.speed, wait = false;
    const next = this.ptr < this.endPtr ? this.steps[this.ptr] : null;
    if (this.mode === 'wait' && next && np > next.t) { np = Math.max(this.pos, next.t); wait = true; if (!this.waitSince) this.waitSince = performance.now(); }
    if (wait !== this.waiting) this.waiting = wait;
    if (this.mode === 'along') {
      while (this.ptr < this.endPtr && this.steps[this.ptr].t + WIN * this.speed < np - input.latency * this.speed) {
        const s = this.steps[this.ptr++]; s.notes.forEach(n => { n.state = 2; }); this.misses++; this.dirty = false;
        this.fail(barAt(sc, s.t), 1); this.feedback = { text: 'Missed', kind: 'bad' };
      }
    }
    // sounds a moment ahead, but never past a note we are waiting for
    const horizon = Math.min(np + LOOK * this.speed, this.mode === 'wait' && next ? next.t : Infinity), after = (t: number) => Math.max(0, (t - np) / this.speed);
    if (this.mode === 'along') {                                                       // count-in
      const b = this.beatLen(), n = Math.round(this.lead / b);
      while (this.countIn < n && this.startT - (n - this.countIn) * b <= horizon) { click(this.countIn === 0, after(this.startT - (n - this.countIn) * b)); this.countIn++; }
    }
    while (this.beatPtr < sc.beats.length && sc.beats[this.beatPtr].t <= horizon) {
      const b = sc.beats[this.beatPtr++]; if (this.metro && b.t < this.endT - 1e-3) click(b.strong, after(b.t));
    }
    while (this.demoPtr < sc.notes.length && sc.notes[this.demoPtr].t <= horizon) {
      const n = sc.notes[this.demoPtr++], rl = this.role(n);
      if (n.t < this.startT - 1e-3 || n.t >= this.endT - 1e-3) continue;
      if ((this.mode === 'demo' && rl !== 'hide') || rl === 'backing') tone(n.midi, clamp((n.ring ?? n.d) / this.speed, 0.2, 6), touch(n), after(n.t));
    }
    this.pos = np;
    if (this.mode === 'demo') {
      while (this.ptr < this.endPtr && this.steps[this.ptr].t <= np) { this.steps[this.ptr].notes.forEach(n => { n.state = 1; }); this.ptr++; }
      this.sync();
    }
    if (np >= this.endT && this.ptr >= this.endPtr) this.finish();
  }
  /** Where the hands are, in song time (free mode has no clock, only steps). */
  handTime(): number {
    if (this.mode !== 'free' || !this.steps.length) return this.pos;
    const i = clamp(Math.floor(this.fpos), 0, this.steps.length - 1), a = this.steps[i], b = this.steps[Math.min(i + 1, this.endPtr - 1)] ?? a;
    return a.t + (b.t - a.t) * clamp(this.fpos - i, 0, 1);
  }
  /** Notes to light up now. */
  current(): Note[] {
    if (!this.score) return [];
    if (this.mode === 'demo' && this.running) {
      const sn = this.score.notes, out: Note[] = [];
      for (let i = lb(sn, this.pos - this.score.maxD - 0.01, byT); i < sn.length && sn[i].t <= this.pos; i++) if (sn[i].t + sn[i].d > this.pos && this.role(sn[i]) !== 'hide') out.push(sn[i]);
      return out;
    }
    return this.ptr < this.endPtr ? this.steps[this.ptr]?.notes ?? [] : [];
  }
}
export const player = new Player();
