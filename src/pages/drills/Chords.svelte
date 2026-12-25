<script lang="ts">
  import { playPhrase } from '../../lib/audio';
  import { CHORD_TYPES, chordFingers, chordName, chordNotes, type ChordType } from '../../lib/generate';
  import { input } from '../../lib/input.svelte';
  import { logDrill, markDone, weakest } from '../../lib/store.svelte';
  import type { Mark } from '../../lib/draw/keys';
  import { T } from '../../lib/draw/theme';
  import { say } from '../../lib/names.svelte';
  import Keyboard from '../../ui/Keyboard.svelte';
  import Shell from './Shell.svelte';

  let { set }: { set: string } = $props();
  const TYPES: Record<string, ChordType[]> = { basic: ['major', 'minor'], triads: ['major', 'minor'], more: ['dim', 'aug', 'sus4'], sevenths: ['dom7', 'maj7', 'min7'] };
  const keys = $derived((TYPES[set] ?? TYPES.triads).flatMap(t => (set === 'basic' ? [0, 2, 4, 5, 7, 9] : Array.from({ length: 12 }, (_, i) => i)).flatMap(pc => (set === 'basic' ? [0] : [0, 1, 2]).map(inv => `chord:${pc}:${t}:${inv}`))));
  // svelte-ignore state_referenced_locally
  let cur = $state(weakest(keys)), right = $state(0), total = $state(0), wrong = $state(false), shown = $state(false), good = $state(false), since = performance.now();
  const q = $derived.by(() => { const [, pc, type, inv] = cur.split(':'); return { pc: +pc, type: type as ChordType, inv: +inv, notes: chordNotes(+pc, type as ChordType, +inv, 57) }; });
  const recent = new Map<number, number>();
  $effect(() => input.onPlay(ns => {
    if (good) return;
    const now = performance.now(), pcs = new Set(q.notes.map(n => n % 12));
    const mine = ns.filter(n => pcs.has(n % 12)); if (!mine.length) { wrong = true; recent.clear(); return; }
    mine.forEach(n => recent.set(n, now)); recent.forEach((t, k) => { if (now - t > 2500) recent.delete(k); });
    // together or one after the other, in any octave, as long as the right note is lowest
    if (new Set([...recent.keys()].map(k => k % 12)).size < pcs.size) return;
    if (Math.min(...recent.keys()) % 12 !== q.notes[0] % 12) { wrong = true; recent.clear(); return; }
    const ok = !wrong && !shown; logDrill(cur, ok, now - since); total++; if (ok) right++; good = true; markDone('chords');
    setTimeout(() => { cur = weakest(keys, cur); recent.clear(); wrong = shown = good = false; since = performance.now(); }, 800);
  }));
  const marks = $derived(new Map<number, Mark>(good || shown ? q.notes.map((n, i) => [n, { color: good ? T.ok : T.R, label: String(chordFingers(q.notes.length, q.inv, 'R')[i]), kind: 'target' as const }]) : []));
</script>
<Shell id="chords" title="Chords by name" {right} {total}>
  <p class="name">{say(chordName(q.pc, q.type))}</p>
  <p class="lead">{CHORD_TYPES[q.type].name}, {['root position', 'first inversion', 'second inversion'][q.inv]}</p>
  <p class="muted" aria-live="polite">{good ? 'Right.' : wrong ? `Not quite. ${q.inv ? 'Check which note is lowest.' : 'Try again, or show it.'}` : 'Play it with any hand, in any octave.'}</p>
  <div class="row"><button onclick={() => (shown = true)}>Show me</button><button onclick={() => playPhrase(q.notes.map(midi => ({ midi, t: 0, d: 1.2 })))}>Hear it</button></div>
  {#snippet keys()}<Keyboard {marks} lo={48} hi={84} />{/snippet}
</Shell>
<style>.name { font-size: clamp(3.5rem, 14vw, 6rem); font-weight: 800; line-height: 1; } .lead { font-size: 1.3rem; }</style>
