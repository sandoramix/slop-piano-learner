// Runs on the audio thread: queues 16-bit PCM pushed in by the Android app and plays it as a stream.
export const WORKLET_SRC = `class PcmIn extends AudioWorkletProcessor {
  constructor() { super(); this.q = []; this.off = 0; this.n = 0;
    this.port.onmessage = e => { this.q.push(e.data); this.n += e.data.length;
      while (this.n > sampleRate && this.q.length > 1) { this.n -= this.q[0].length - this.off; this.q.shift(); this.off = 0; } }; }
  process(_, outs) { const out = outs[0][0]; let i = 0;
    while (i < out.length && this.q.length) { const b = this.q[0], k = Math.min(out.length - i, b.length - this.off);
      out.set(b.subarray(this.off, this.off + k), i); i += k; this.off += k; this.n -= k;
      if (this.off >= b.length) { this.q.shift(); this.off = 0; } }
    return true; } }
registerProcessor('pcm-in', PcmIn);`;
