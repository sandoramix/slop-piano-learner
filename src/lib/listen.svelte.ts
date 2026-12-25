// Listening to a piece in the lists and on its page. One piece at a time; every play button and note strip shows the same state.
import { quiet, tone, touch } from './audio';
import type { Score } from './score';
import { clamp, lb, byT } from './util';

const AHEAD = 1.2;                               // seconds of notes handed to the sound engine early, so a busy page never stutters
class Listen {
  key = $state(''); on = $state(false); loading = $state(false); error = $state('');
  pos = $state(0); start = $state(0); end = $state(1);
  private sc: Score | null = null; private t0 = 0; private next = 0; private timer = 0; private job = 0;
  private stops: { end: number; stop: () => void }[] = [];

  /** Play or pause this piece. `get` is only asked when the piece is not the one already loaded. */
  async toggle(key: string, get: () => Score | Promise<Score>) {
    if (key === this.key && (this.on || this.loading)) { this.pause(); return; }
    if (key !== this.key || !this.sc) {
      this.stop(); this.key = key; this.loading = true; const job = this.job;
      try { const sc = await get(); if (job !== this.job) return; this.use(sc); }
      catch (e: any) { if (job === this.job) { this.loading = false; this.error = e.message; } return; }
    }
    this.run();
  }
  /** Move to a time in the piece; keeps playing if it was playing. */
  seek(key: string, sc: Score, t: number) {
    if (key !== this.key || !this.sc) { this.stop(); this.key = key; this.use(sc); }
    const on = this.on; this.pause(); this.pos = clamp(t, this.start, this.end); if (on) this.run();
  }
  pause() { this.job++; this.loading = false; if (this.on) this.pos = this.time(performance.now()); this.hush(); this.on = false; }
  stop() { this.pause(); this.key = ''; this.sc = null; this.pos = 0; this.error = ''; }
  time(now: number) { return this.on ? clamp((now - this.t0) / 1000, this.start, this.end) : this.pos; }
  share(key: string) { return key === this.key && this.sc ? clamp((this.pos - this.start) / (this.end - this.start), 0, 1) : 0; }

  private use(sc: Score) { this.sc = sc; this.loading = false; this.error = ''; this.start = sc.notes[0]?.t ?? 0; this.end = Math.max(this.start + 0.1, ...sc.notes.map(n => n.t + n.d)); this.pos = this.start; }
  private run() {
    if (this.pos > this.end - 0.1) this.pos = this.start;
    this.t0 = performance.now() + 60 - this.pos * 1000; this.next = lb(this.sc!.notes, this.pos - 1e-3, byT); this.on = true;
    clearInterval(this.timer); this.timer = window.setInterval(() => this.pump(), 100); this.pump();
  }
  private pump() {
    const now = performance.now(), t = (now - this.t0) / 1000, ns = this.sc!.notes; this.pos = clamp(t, this.start, this.end);
    for (; this.next < ns.length && ns[this.next].t <= t + AHEAD; this.next++) {
      const n = ns[this.next]; if (this.sc!.tracks[n.tr]?.mode === 'hide') continue;
      this.stops.push({ end: n.t + (n.ring ?? n.d), stop: tone(n.midi, n.ring ?? n.d, touch(n), Math.max(0, n.t - t)) });
    }
    this.stops = this.stops.filter(s => s.end > t - 0.5);
    quiet.until = Math.max(quiet.until, now + 700);          // the microphone must not take this for your playing
    if (t > this.end + 0.4) { this.hush(); this.on = false; this.pos = this.start; }
  }
  private hush() { clearInterval(this.timer); this.stops.forEach(s => s.stop()); this.stops = []; }
}
export const listen = new Listen();