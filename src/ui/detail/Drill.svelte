<script lang="ts">
  import Play from '@lucide/svelte/icons/play';
  import { drillById, unitsWith } from '../../lib/catalog';
  import { fingerAll } from '../../lib/fingering';
  import { KEYS, MINOR_KEYS, PROGRESSIONS, progressionScore, SCALE_TYPES, scaleScore, SIGHT_LEVELS, type ScaleType } from '../../lib/generate';
  import { say } from '../../lib/names.svelte';
  import { href } from '../../lib/router.svelte';
  import type { Score } from '../../lib/score';
  import { progress } from '../../lib/store.svelte';
  import type { Hand } from '../../lib/util';
  import Detail from '../Detail.svelte';
  import Links from '../Links.svelte';
  import Preview from '../Preview.svelte';
  let { id, preset = '' }: { id: string; preset?: string } = $props();
  // svelte-ignore state_referenced_locally
  const [t0 = 'major', k0 = '0'] = preset.split('/').slice(1);
  let s = $state({ type: t0 as ScaleType, pc: +k0, hands: 'both' as Hand | 'both', oct: 1, contrary: false }), p = $state({ id: 'pop', pc: 0, pat: 'block' as 'block' | 'broken' }), clef = $state('both'), set = $state('basic'), rl = $state(1);
  const d = $derived(drillById(id)!), apart = $derived(s.contrary && s.hands === 'both' && s.type !== 'five');
  const arg = $derived(id === 'scales' ? `scales/${s.type}/${s.pc}/${s.hands}/${s.oct}/${apart ? 1 : 0}` : id === 'progressions' ? `progressions/${p.id}/${p.pc}/${p.pat}` : id === 'chords' ? 'chords/' + set : id === 'reading' ? 'reading/' + clef : id === 'rhythm' ? 'rhythm/' + rl : id.replace('-', '/'));
  const score = $derived.by((): Score | null => {
    const sc = id === 'scales' ? scaleScore({ type: s.type, pc: s.pc, hands: s.hands, octaves: s.oct, contrary: apart, bpm: 72 }) : id === 'progressions' ? progressionScore(p.id, p.pc, p.pat, 72) : null;
    if (sc) fingerAll(sc); return sc;
  });
</script>
<Detail kicker={d.group} title={d.title} text={d.how} piano={score ? pre : undefined}>
  {#snippet actions()}<a class="btn go big" href={href('drill', arg)}><Play size={18} fill="currentColor" /> Start exercise</a>{/snippet}
  {#if !id.startsWith('ear') && id !== 'free'}<section class="opts"><h2>Options</h2>
    {#if id === 'scales'}
      <label class="field">Pattern <select bind:value={s.type}>{#each SCALE_TYPES as t (t.id)}<option value={t.id}>{t.name}</option>{/each}</select></label>
      <label class="field">Key <select bind:value={s.pc}>{#each s.type === 'minor' || s.type === 'arpm' ? MINOR_KEYS : KEYS as k, i (i)}<option value={i}>{say(k)}</option>{/each}</select></label>
      <label class="field">Hands <select bind:value={s.hands}><option value="both">Both</option><option value="R">Right</option><option value="L">Left</option></select></label>
      {#if s.type !== 'five'}<label class="field">Length <select bind:value={s.oct}><option value={1}>1 octave</option><option value={2}>2 octaves</option></select></label>{/if}
      {#if s.hands === 'both' && s.type !== 'five'}<label class="field">Hands move apart <input type="checkbox" bind:checked={s.contrary}></label>{/if}
    {:else if id === 'progressions'}
      <label class="field">Progression <select bind:value={p.id}>{#each PROGRESSIONS as x (x.id)}<option value={x.id}>{x.name}: {x.about}</option>{/each}</select></label>
      <label class="field">Key <select bind:value={p.pc}>{#each KEYS as k, i (k)}<option value={i}>{say(k)}</option>{/each}</select></label>
      <label class="field">Pattern <select bind:value={p.pat}><option value="block">Block chords</option><option value="broken">Broken chords</option></select></label>
    {:else if id === 'chords'}<label class="field">Chords <select bind:value={set}><option value="basic">Six easy chords</option><option value="triads">All major and minor, inverted</option><option value="more">Diminished, augmented, suspended</option><option value="sevenths">Sevenths</option></select></label>
    {:else if id === 'reading'}<label class="field">Clef <select bind:value={clef}><option value="both">Both</option><option value="R">Treble</option><option value="L">Bass</option></select></label>
    {:else if id === 'sight'}<label class="field">Level <select bind:value={progress.sight.level}>{#each SIGHT_LEVELS as l, i (l)}<option value={i + 1}>{i + 1}. {l}</option>{/each}</select></label>
    {:else if id === 'rhythm'}<label class="field">Rhythms <select bind:value={rl}><option value={1}>Quarters and halves</option><option value={2}>Eighths</option><option value={3}>Dotted</option><option value={4}>Off the beat</option><option value={5}>Sixteenths</option></select></label>{/if}
  </section>{/if}
  <Links units={unitsWith('drills', id)} />
</Detail>
{#snippet pre()}{#key score}<Preview score={score!} />{/key}{/snippet}
<style>.opts { max-width: 520px; } .opts :global(.field) { border-top: 1px solid var(--line); padding-top: 8px; }</style>