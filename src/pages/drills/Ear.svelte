<script lang="ts">
  import Volume from '@lucide/svelte/icons/volume-2';
  import { playPhrase } from '../../lib/audio';
  import { CHORD_TYPES, type ChordType } from '../../lib/generate';
  import { input } from '../../lib/input.svelte';
  import { logDrill, progress, weakest } from '../../lib/store.svelte';
  import { clamp, pick } from '../../lib/util';
  import type { Mark } from '../../lib/draw/keys';
  import { T } from '../../lib/draw/theme';
  import { sayPc } from '../../lib/names.svelte';
  import Keyboard from '../../ui/Keyboard.svelte';
  import Shell from './Shell.svelte';

  let { kind }: { kind: string } = $props();
  const INTERVALS: [number, string][] = [[12, 'Octave'], [7, 'Fifth'], [4, 'Major third'], [3, 'Minor third'], [5, 'Fourth'], [2, 'Whole step'], [1, 'Half step'], [9, 'Major sixth'], [8, 'Minor sixth'], [10, 'Minor seventh'], [11, 'Major seventh'], [6, 'Tritone']];
  const CHORDS: ChordType[] = ['major', 'minor', 'dom7', 'dim', 'maj7', 'min7', 'aug', 'sus4'];
  // new answers join once the ones in play are reliable
  const mastered = (k: string) => { const d = progress.drills[k]; return !!d && d.n >= 4 && d.ok >= 0.75; };
  const pool = $derived.by(() => {
    const all = kind === 'chords' ? CHORDS.map(c => 'ear:c:' + c) : INTERVALS.map(i => 'ear:i:' + i[0]);
    let n = kind === 'chords' ? 2 : 3; while (n < all.length && all.slice(0, n).every(mastered)) n++; return all.slice(0, n);
  });
  const label = (k: string) => { const [, t, v] = k.split(':'); return t === 'c' ? CHORD_TYPES[v as ChordType].name : INTERVALS.find(i => i[0] === +v)![1]; };
  let cur = $state(''), picked = $state(''), right = $state(0), total = $state(0), started = $state(false), since = 0;
  let phrase = $state.raw<{ midi: number; t: number; d: number }[]>([]), got = $state(0), wrong = $state<number | null>(null), len = $state(3), won = $state(false);

  function next() {
    started = true; picked = ''; got = 0; wrong = null; won = false; since = performance.now();
    if (kind === 'melody') {
      let i = pick([0, 2, 4]); const deg = [60, 62, 64, 65, 67, 69, 71, 72];
      phrase = Array.from({ length: len }, (_, k) => { if (k) i = clamp(i + pick([-2, -1, 1, 2]), 0, len > 4 ? 7 : 4); return { midi: deg[i], t: k * 0.6, d: 0.55 }; });
    } else {
      cur = weakest(pool); const [, t, v] = cur.split(':'), root = 55 + Math.floor(Math.random() * 10);
      phrase = t === 'c' ? CHORD_TYPES[v as ChordType].iv.map(i => ({ midi: root + i, t: 0, d: 1.6 })) : [{ midi: root, t: 0, d: 0.8 }, { midi: root + +v, t: 0.7, d: 1 }];
    }
    playPhrase(phrase);
  }
  function answer(k: string) { if (picked) return; picked = k; const ok = k === cur; total++; if (ok) right++; logDrill(cur, ok, performance.now() - since); if (ok) setTimeout(next, 900); }
  $effect(() => input.onPlay(ns => {
    if (kind !== 'melody' || !started || won) return;
    if (ns.some(n => n % 12 === phrase[got].midi % 12)) {
      got++; if (got < phrase.length) return;
      won = true; total++; if (wrong === null) { right++; if (right % 3 === 0) len = Math.min(8, len + 1); } setTimeout(next, 1000);
    } else { wrong = ns[0]; got = 0; }
  }));
  const marks = $derived(new Map<number, Mark>(started ? [...phrase.slice(0, got).map(n => [n.midi, { color: T.ok, kind: 'good' }] as [number, Mark]), ...(got === 0 ? [[phrase[0].midi, { color: T.ok, kind: 'hint' }] as [number, Mark]] : [])] : []));
</script>
<Shell id="ear-{kind}" title={{ chords: 'Hear chords', melody: 'Play it back' }[kind] ?? 'Hear intervals'} {right} {total} keys={kind === 'melody' ? kb : undefined}>
  {#if !started}
    <h1>{kind === 'melody' ? 'Listen, then play it back' : 'What do you hear?'}</h1>
    <p class="muted">{kind === 'melody' ? 'The first note is marked. It gets longer as you get better.' : 'You start with a few choices. More appear once you know those.'}</p>
    <button class="go big" onclick={next}><Volume size={22} /> Start</button>
  {:else}
    <button class="big" onclick={() => playPhrase(phrase)}><Volume size={22} /> Play again</button>
    {#if kind === 'melody'}
      <p class="lead num" aria-live="polite">{won ? 'Right.' : wrong !== null && !got ? 'Start again from the first note.' : `${got} of ${phrase.length}`}</p>
      {#if wrong !== null}<button class="plain" onclick={() => { total++; next(); }}>Skip ({phrase.map(n => sayPc(n.midi)).join(' ')})</button>{/if}
    {:else}
      <div class="ans">{#each pool as k (k)}<button class={['big', { on: picked && k === cur, no: picked === k && k !== cur }]} onclick={() => answer(k)}>{label(k)}</button>{/each}</div>
      <p class="lead" aria-live="polite">{!picked ? '' : picked === cur ? 'Right.' : `It was: ${label(cur).toLowerCase()}. Listen once more.`}</p>
      {#if picked && picked !== cur}<button class="go" onclick={next}>Next</button>{/if}
    {/if}
  {/if}
</Shell>
{#snippet kb()}<Keyboard {marks} lo={55} hi={76} minKeys={24} />{/snippet}
<style>.ans { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; max-width: 720px; } .ans button::first-letter { text-transform: uppercase; } .no { border-color: var(--bad); color: var(--bad); } .lead { font-size: 1.2rem; min-height: 1.5em; }</style>
