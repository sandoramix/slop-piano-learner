<script lang="ts">
  import { untrack } from 'svelte';
  import { fingerAll } from '../lib/fingering';
  import { progressionScore, scaleScore, SIGHT_LEVELS, sightPiece, type ScaleType } from '../lib/generate';
  import { player, type Result } from '../lib/player.svelte';
  import { leave } from '../lib/router.svelte';
  import type { Score } from '../lib/score';
  import { logDrill, markDone, progress } from '../lib/store.svelte';
  import type { Hand } from '../lib/util';
  import { tell } from '../lib/names.svelte';
  import PlayerView from '../ui/PlayerView.svelte';
  import Chords from './drills/Chords.svelte';
  import Ear from './drills/Ear.svelte';
  import Free from './drills/Free.svelte';
  import Reading from './drills/Reading.svelte';
  import Rhythm from './drills/Rhythm.svelte';

  // scales/<type>/<key>/<hands>/<octaves>/<contrary>  progressions/<id>/<key>/<pattern>  sight  reading/<clef>  chords/<set>  ear/<kind>  rhythm/<level>  free
  let { arg }: { arg: string } = $props();
  // svelte-ignore state_referenced_locally
  const [kind, a = '', b = '', c = '', d = '', e = ''] = arg.split('/');
  const generated = kind === 'scales' || kind === 'progressions' || kind === 'sight';
  let ready = $state(false), said = $state(''), title = $state(''), round = $state(0);
  const back = () => leave('practice', kind);

  function make(): Score {
    if (kind === 'scales') return scaleScore({ type: (a || 'five') as ScaleType, pc: +b || 0, hands: (c || 'both') as Hand | 'both', octaves: +d || 1, contrary: e === '1', bpm: 72 });
    if (kind === 'progressions') return progressionScore(a || 'pop', +b || 0, c === 'broken' ? 'broken' : 'block', 72);
    return sightPiece(progress.sight.level);
  }
  function load() {
    const sc = make(); fingerAll(sc); title = sc.title; ready = false;
    player.load(sc); player.setMode(kind === 'sight' ? 'along' : 'wait'); player.metro = kind === 'sight'; round++; ready = true;
  }
  if (generated) load();
  $effect(() => () => untrack(() => player.unload()));

  function result(r: Result) {
    if (r.mode === 'demo') return;
    if (kind !== 'sight') { logDrill(`${kind}:${a || 'five'}:${b || 0}`, r.acc >= 0.9, 0); markDone('warm'); return; }
    const s = progress.sight, was = s.level;
    s.hist.push({ at: Date.now(), level: was, acc: +r.acc.toFixed(2) }); if (s.hist.length > 200) s.hist.shift();
    if (r.acc >= 0.85) s.level = Math.min(10, was + 1); else if (r.acc < 0.5) s.level = Math.max(1, was - 1);
    said = s.level > was ? `Up to level ${s.level}: ${SIGHT_LEVELS[s.level - 1].toLowerCase()}.` : s.level < was ? `Back to level ${s.level} for now.` : `Stay on level ${was}. 85% moves you up.`;
    markDone('sight');
  }
</script>

{#if generated}
  {#if ready}{#key round}
    {#if kind === 'sight'}
      <PlayerView title={tell(title)} test onback={back} onresult={result}>
        {#snippet after()}<p>{said}</p><div class="row"><button class="go" onclick={load}>Next piece</button><button onclick={back}>Stop here</button></div>{/snippet}
      </PlayerView>
    {:else}<PlayerView title={tell(title)} onback={back} onresult={result} />{/if}
  {/key}{/if}
{:else if kind === 'reading'}<Reading clef={a || 'both'} />
{:else if kind === 'chords'}<Chords set={a || 'triads'} />
{:else if kind === 'ear'}<Ear kind={a || 'intervals'} />
{:else if kind === 'rhythm'}<Rhythm start={+a || 1} />
{:else if kind === 'free'}<Free />
{:else}<div class="page"><h1>There is no such exercise</h1><p><button onclick={back}>All exercises</button></p></div>{/if}
