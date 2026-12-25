<script lang="ts">
  import { input } from '../../lib/input.svelte';
  import { music } from '../../lib/score';
  import { logDrill, weakest } from '../../lib/store.svelte';
  import { noteName, type Hand } from '../../lib/util';
  import type { Mark } from '../../lib/draw/keys';
  import { T } from '../../lib/draw/theme';
  import { sayPc } from '../../lib/names.svelte';
  import Keyboard from '../../ui/Keyboard.svelte';
  import Sheet from '../../ui/Sheet.svelte';
  import Shell from './Shell.svelte';

  let { clef }: { clef: string } = $props();
  const NAT = [0, 2, 4, 5, 7, 9, 11], range = (h: Hand, lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(m => NAT.includes(m % 12)).map(m => `read:${h}:${m}`);
  const keys = $derived([...(clef !== 'L' ? range('R', 60, 81) : []), ...(clef !== 'R' ? range('L', 40, 60) : [])]);
  // svelte-ignore state_referenced_locally
  let cur = $state(weakest(keys)), right = $state(0), total = $state(0), missed = $state<number | null>(null), good = $state(false), since = performance.now();
  const hand = $derived(cur.split(':')[1] as Hand), midi = $derived(+cur.split(':')[2]);
  const score = $derived(music({ key: 0, [hand]: noteName(midi) + ':w' }));
  $effect(() => input.onPlay(ns => {
    if (good) return;
    const m = ns[0];
    if (ns.some(n => n % 12 === midi % 12)) {                                    // any octave counts: the name is what is trained
      if (missed === null) { right++; logDrill(cur, true, performance.now() - since); }
      total++; good = true; setTimeout(() => { cur = weakest(keys, cur); missed = null; good = false; since = performance.now(); }, 450);
    } else { if (missed === null) logDrill(cur, false, performance.now() - since); missed = m; }
  }));
  const marks = $derived(new Map<number, Mark>(good ? [[midi, { color: T.ok, kind: 'good' }]] : missed !== null ? [[midi, { color: T.ok, kind: 'hint' }], [missed, { color: T.bad, kind: 'bad' }]] : []));
</script>
<Shell id="reading" title="Read single notes" {right} {total}>
  <h1>Play this note</h1>
  <div class="card panel"><Sheet {score} scale={1.9} staves={[hand]} /></div>
  <p class="say" aria-live="polite">{good ? `Yes, ${sayPc(midi)}` : missed !== null ? `That was ${sayPc(missed)}. This one is ${sayPc(midi)}.` : ' '}</p>
  {#snippet keys()}<Keyboard {marks} lo={40} hi={81} labels="c" />{/snippet}
</Shell>
<style>.card { width: min(340px, 100%); } .say { font-size: 1.25rem; font-weight: 700; min-height: 1.6em; }</style>
