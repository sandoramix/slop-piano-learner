<script lang="ts">
  import { KEYS, MINOR_KEYS, PROGRESSIONS, SCALE_TYPES, SIGHT_LEVELS, type ScaleType } from '../lib/generate';
  import { say } from '../lib/names.svelte';
  import { go } from '../lib/router.svelte';
  import { progress } from '../lib/store.svelte';
  let s = $state({ type: 'major' as ScaleType, pc: 0, hands: 'both', oct: 1, contrary: false }), p = $state({ id: 'pop', pc: 0, pat: 'block' }), clef = $state('both'), set = $state('basic'), rl = $state(1);
</script>
{#snippet item(title: string, about: string, controls: import('svelte').Snippet | null, to: () => string)}
  <li><div class="tx"><h2>{title}</h2><p class="muted small">{about}</p></div>
    <div class="row c">{@render controls?.()}</div><button class="go" aria-label="Start: {title}" onclick={() => go('drill', to())}>Start</button></li>
{/snippet}
{#snippet scales()}
  <select bind:value={s.type} aria-label="Pattern">{#each SCALE_TYPES as t (t.id)}<option value={t.id}>{t.name}</option>{/each}</select>
  <select bind:value={s.pc} aria-label="Key">{#each s.type === 'minor' || s.type === 'arpm' ? MINOR_KEYS : KEYS as k, i (i)}<option value={i}>{say(k)}</option>{/each}</select>
  <select bind:value={s.hands} aria-label="Hands"><option value="both">Both hands</option><option value="R">Right hand</option><option value="L">Left hand</option></select>
  {#if s.type !== 'five'}<select bind:value={s.oct} aria-label="Octaves"><option value={1}>1 octave</option><option value={2}>2 octaves</option></select>{/if}
  {#if s.hands === 'both' && s.type !== 'five'}<label class="row small"><input type="checkbox" bind:checked={s.contrary}> Hands move apart</label>{/if}
{/snippet}
{#snippet progs()}
  <select bind:value={p.id} aria-label="Progression">{#each PROGRESSIONS as x (x.id)}<option value={x.id}>{x.name}: {x.about}</option>{/each}</select>
  <select bind:value={p.pc} aria-label="Key">{#each KEYS as k, i (k)}<option value={i}>{say(k)}</option>{/each}</select>
  <select bind:value={p.pat} aria-label="Pattern"><option value="block">Block chords</option><option value="broken">Broken chords</option></select>
{/snippet}
{#snippet clefs()}<select bind:value={clef} aria-label="Clef"><option value="both">Both clefs</option><option value="R">Treble clef</option><option value="L">Bass clef</option></select>{/snippet}
{#snippet sets()}<select bind:value={set} aria-label="Chords"><option value="basic">Six easy chords</option><option value="triads">All major and minor, inverted</option><option value="more">Diminished, augmented, suspended</option><option value="sevenths">Sevenths</option></select>{/snippet}
{#snippet sight()}<select bind:value={progress.sight.level} aria-label="Level">{#each SIGHT_LEVELS as l, i (l)}<option value={i + 1}>{i + 1}. {l}</option>{/each}</select>{/snippet}
{#snippet rhy()}<select bind:value={rl} aria-label="Level"><option value={1}>Quarters and halves</option><option value={2}>Eighths</option><option value={3}>Dotted</option><option value={4}>Off the beat</option><option value={5}>Sixteenths</option></select>{/snippet}

<div class="page">
  <div class="stack"><h1>Practice</h1><p class="muted">Short exercises that pick what you find hardest. Two or three minutes each is enough.</p></div>
  {#each [['Hands'], ['Reading'], ['Ear'], ['Your own']] as [g] (g)}
    <section><h3>{g}</h3><ul class="panel">
      {#if g === 'Hands'}
        {@render item('Scales and arpeggios', 'Every key, with the standard fingering', scales, () => `scales/${s.type}/${s.pc}/${s.hands}/${s.oct}/${s.contrary && s.hands === 'both' ? 1 : 0}`)}
        {@render item('Chords', 'A name appears, you play it', sets, () => 'chords/' + set)}
        {@render item('Chord progressions', 'Change chords with the smallest moves', progs, () => `progressions/${p.id}/${p.pc}/${p.pat}`)}
      {:else if g === 'Reading'}
        {@render item('Sight reading', 'A new piece every time. The level follows you', sight, () => 'sight')}
        {@render item('Read notes', 'One note, find it fast', clefs, () => 'reading/' + clef)}
        {@render item('Rhythm', 'Tap what is written', rhy, () => 'rhythm/' + rl)}
      {:else if g === 'Ear'}
        {@render item('Hear intervals', 'How far apart are two notes?', null, () => 'ear/intervals')}
        {@render item('Hear chords', 'Major, minor or something else?', null, () => 'ear/chords')}
        {@render item('Play it back', 'Repeat a short melody by ear', null, () => 'ear/melody')}
      {:else}
        {@render item('Free play', 'Chord names, scale lights, metronome and recording', null, () => 'free')}
      {/if}
    </ul></section>
  {/each}
</div>
<style>
  section { display: grid; gap: 10px; } .panel { padding-block: 4px; }
  li { display: grid; grid-template-columns: minmax(200px, 1fr) 1.4fr auto; align-items: center; gap: 10px 20px; padding: 14px 0; } li + li, .panel > :global(li + li) { border-top: 1px solid var(--soft); }
  h2 { font-size: 1.15rem; } .c { justify-content: flex-end; } select { max-width: 270px; }
  @media (max-width: 760px) { li { grid-template-columns: 1fr auto; } .c { grid-column: 1 / -1; grid-row: 2; justify-content: flex-start; } .c:empty { display: none; } }
</style>
