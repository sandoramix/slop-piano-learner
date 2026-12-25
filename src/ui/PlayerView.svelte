<script lang="ts">
  // The practice screen: overview strip, stage, controls. Used for songs, scales and sight reading.
  import type { Snippet } from 'svelte';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import ChevronsLeft from '@lucide/svelte/icons/chevrons-left';
  import ChevronsRight from '@lucide/svelte/icons/chevrons-right';
  import Maximize from '@lucide/svelte/icons/maximize';
  import Minimize from '@lucide/svelte/icons/minimize';
  import Layers from '@lucide/svelte/icons/layers';
  import Minus from '@lucide/svelte/icons/minus';
  import MoveIcon from '@lucide/svelte/icons/move-horizontal';
  import Plus from '@lucide/svelte/icons/plus';
  import Zap from '@lucide/svelte/icons/zap';
  import Pause from '@lucide/svelte/icons/pause';
  import Play from '@lucide/svelte/icons/play';
  import Repeat from '@lucide/svelte/icons/repeat';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import Sliders from '@lucide/svelte/icons/sliders-horizontal';
  import Metronome from '@lucide/svelte/icons/metronome';
  import { barAtX, drawOverview } from '../lib/draw/lane';
  import { device, keepAwake, toggleFullscreen } from '../lib/device.svelte';
  import { describeMove, type Move } from '../lib/hands';
  import { input } from '../lib/input.svelte';
  import { player, type Mode, type Result } from '../lib/player.svelte';
  import { LIMIT_SHORT, limitsOf } from '../lib/playable';
  import { barAt, partsOf } from '../lib/score';
  import { prefs, progress } from '../lib/store.svelte';
  import { byT, lb, plural } from '../lib/util';
  import { sayNote } from '../lib/names.svelte';
  import { quick, type Act } from '../lib/quick.svelte';
  import Celebrate from './Celebrate.svelte';
  import Dialog from './Dialog.svelte';
  import HandStyle from './HandStyle.svelte';
  import InputButton from './InputButton.svelte';
  import Limits from './Limits.svelte';
  import Seg from './Seg.svelte';
  import Stage from './Stage.svelte';
  import Stars from './Stars.svelte';

  interface Props { title: string; onback: () => void; test?: boolean; onresult?: (r: Result) => void; after?: Snippet<[Result]> }
  let { title, onback, test = false, onresult, after }: Props = $props();
  let options = $state(false), movesOpen = $state(false), ov = $state<HTMLCanvasElement>();
  const trouble = $derived(progress.songs[player.songId]?.errs ?? {});
  const bars = $derived(player.score?.measures.length ?? 1), parts = $derived(player.score ? partsOf(player.score.measures) : []);
  const part = $derived(player.wholeRange ? 'all' : parts.some(([a, b]) => a === player.rangeA && b === player.rangeB) ? player.rangeA + ':' + player.rangeB : 'custom');
  const MODES: [Mode, string, string][] = [
    ['wait', 'Wait for me', 'The music stops until you play the right keys.'], ['along', 'In time', 'The music keeps going. You are graded on notes and timing.'],
    ['free', 'No rhythm', 'Notes are lined up one after the other. Take all the time you need.'], ['demo', 'Listen', 'The app plays it. Watch the hands.'],
  ];

  $effect(() => { player.onFinish = r => onresult?.(r); return () => { player.onFinish = null; }; });
  $effect(() => { keepAwake(true); return () => { keepAwake(false); player.setRunning(false); }; });
  $effect(() => {
    let raf = 0; const t = trouble;
    const tick = () => { raf = requestAnimationFrame(tick); if (ov) drawOverview(ov, t); };
    tick(); return () => cancelAnimationFrame(raf);
  });

  // overview: tap = go to that bar, drag = practise those bars
  let drag: { from: number; moved: boolean } | null = null;
  // places two hands cannot play as written; lessons and drills are made to be played
  const limits = $derived.by(() => { const sc = player.score, { L, R } = player.plans; return sc && L && R && !test ? limitsOf(sc, { L, R }) : []; }), limit = $derived(limits.find(l => l.bars.includes(player.bar + 1)));
  const ovBar = (e: PointerEvent) => barAtX(ov!, e.clientX - ov!.getBoundingClientRect().left);
  function ovMove(e: PointerEvent) { if (!drag) return; const b = ovBar(e); if (b !== drag.from) drag.moved = true; if (drag.moved) player.setRange(Math.min(b, drag.from), Math.max(b, drag.from)); }

  const worst = (errs: Record<string | number, number>) => Object.entries(errs).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).map(([b]) => +b);
  function practiseBars(a: number, b: number, speed?: number) {
    player.result = null; player.setMode('wait'); player.loop = true; if (speed) player.speed = speed;
    player.setRange(Math.max(0, a), Math.min(bars - 1, b)); options = movesOpen = false; player.toggle();
  }
  // the hardest hand shifts, one entry per distinct movement
  const moves = $derived.by(() => {
    void player.version; const seen = new Map<string, Move & { times: number }>();
    for (const h of ['R', 'L'] as const) for (const m of player.plans[h]?.moves ?? []) {
      const k = h + m.from.midi + m.from.f + m.to.midi + m.to.f, o = seen.get(k);
      if (o) { o.times++; if (m.hard > o.hard) Object.assign(o, m); } else seen.set(k, { ...m, times: 1 });
    }
    return [...seen.values()].sort((a, b) => b.hard - a.hard).slice(0, 15);
  });
  function practiseMove(m: Move) {
    player.setHands(m.hand); const sc = player.score!, b = barAt(sc, m.t), a = barAt(sc, m.from.t);
    practiseBars(a, b, Math.min(player.speed, 0.7));
    const i = lb(player.steps, m.from.t - 1e-3, byT); player.seek(Math.max(player.startPtr, i - 1));
  }
  // ---------- quick actions: one press, no dialog, and you keep your place ----------
  const VIEWS = [['falling', 'Notes'], ['sheet', 'Sheet'], ['both', 'Both']] as const;
  const faster = (d: number) => { player.speed = Math.min(1.5, Math.max(0.2, Math.round((player.speed + d) * 20) / 20)); };
  const ACTS = (): Act[] => [
    { id: 'play', name: player.mode === 'free' ? 'Restart' : player.running ? 'Pause' : 'Play', key: 'Space', run: () => player.toggle() },
    { id: 'again', name: 'Start over', key: 'Backspace', run: () => player.restart() },
    { id: 'loop', name: player.wholeRange ? 'Loop this bar' : 'Loop the chosen bars', key: 'Enter', on: player.loop, run: () => player.loopHere() },
    { id: 'hear', name: 'Hear the next notes', key: '↓', run: () => player.hearNext() },
    { id: 'L', name: 'Left hand only', key: '1', on: player.handPick === 'L', run: () => player.setHands('L') },
    { id: 'LR', name: 'Both hands', key: '2', on: player.handPick === 'both', run: () => player.setHands('both') },
    { id: 'R', name: 'Right hand only', key: '3', on: player.handPick === 'R', run: () => player.setHands('R') },
    { id: 'slow', name: 'Slower', key: '-', run: () => faster(-0.05) }, { id: 'fast', name: 'Faster', key: '+', run: () => faster(0.05) }, { id: 'norm', name: 'Normal speed', key: '0', on: player.speed === 1, run: () => { player.speed = 1; } },
    ...VIEWS.map(([v, t], i) => ({ id: 'v' + v, name: `View: ${t.toLowerCase()}`, key: String(4 + i), on: prefs.view === v, run: () => { prefs.view = v; } })),
    { id: 'nums', name: 'Finger numbers on the sheet', key: '7', on: prefs.sheetNums, run: () => { prefs.sheetNums = !prefs.sheetNums; } },
    { id: 'hands', name: 'Hands on the keyboard', key: '8', on: prefs.hands, run: () => { prefs.hands = !prefs.hands; } },
    { id: 'metro', name: 'Metronome', key: '9', on: player.metro, run: () => { player.metro = !player.metro; } },
    ...MODES.map(([m, t]) => ({ id: 'm' + m, name: `Mode: ${t.toLowerCase()}`, on: player.mode === m, run: () => player.setMode(m) })),
    ...worst(trouble).slice(0, 3).map(b => ({ id: 'b' + b, name: `Practise trouble spot, bar ${b + 1}`, run: () => practiseBars(b - 1, b + 1) })),
    { id: 'moves', name: 'Hand moves in this piece', run: () => { movesOpen = true; } }, { id: 'opt', name: 'All options', run: () => { options = true; } },
  ];
  $effect(() => { if (test) return; quick.acts = ACTS; return () => { quick.acts = () => []; }; });
  function key(e: KeyboardEvent) {
    if (document.querySelector('dialog[open]') || (e.target as HTMLElement).matches('input:not([type=range],[type=checkbox]), textarea, select')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!test && !(e.key === 'Enter' && (e.target as HTMLElement).matches('button, a'))) {
      const k = e.key === '=' ? '+' : e.key === 'ArrowDown' ? '↓' : e.key, a = k === ' ' ? undefined : ACTS().find(x => x.key === k);
      if (a) { e.preventDefault(); if (!e.repeat || k === '+' || k === '-') a.run(); return; }
    }
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) player.toggle(); }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      if ((e.target as HTMLElement).matches('input[type=range]') || test) return;
      e.preventDefault(); const d = e.code === 'ArrowLeft' ? -1 : 1; if (e.shiftKey) player.stepBar(d); else player.seek(player.ptr + d);
    }
  }
  const verdict = (r: Result) => test ? (r.acc >= 0.85 ? 'Well read' : r.acc >= 0.5 ? 'Getting there' : 'Tricky one') : r.mode === 'along' ? (r.acc >= 0.95 ? 'Clean run' : r.acc >= 0.8 ? 'Nearly there' : 'Slow it down and go again') : r.acc >= 0.95 ? 'No wrong notes' : 'Finished';
  const timing = (r: Result) => (Math.abs(r.biasMs) < 35 ? 'Your timing is centred.' : r.biasMs < 0 ? `You rush by about ${-r.biasMs} ms.` : `You drag by about ${r.biasMs} ms.`);
</script>

<svelte:window onkeydown={key} />

<div class="view lacquer">
  <header>
    <button class="icon plain" aria-label="Back" onclick={onback}><ArrowLeft size={22} /></button>
    <div class="title"><b>{title}</b><span class="small muted num">Bar {player.bar + 1} of {bars}{player.loops ? ` · loop ${player.loops + 1}` : ''}{limit ? ` · ${LIMIT_SHORT[limit.kind]}` : ''}</span></div>
    {#if !test}<div class="modes"><Seg label="Practice mode" value={player.mode} options={MODES.map(([v, t]) => [v, t] as const)} onpick={m => player.setMode(m)} /></div>{/if}
    <div class="right"><InputButton />
    {#if device.canFullscreen}<button class="icon plain fs" aria-label={device.fullscreen ? 'Leave fullscreen' : 'Fullscreen'} onclick={toggleFullscreen}>{#if device.fullscreen}<Minimize size={20} />{:else}<Maximize size={20} />{/if}</button>{/if}</div>
  </header>
  {#if !test}
    <canvas class="ov" bind:this={ov} title="Tap a bar to go there. Drag across bars to practise only those." onpointerdown={e => { ov!.setPointerCapture(e.pointerId); drag = { from: ovBar(e), moved: false }; }}
      onpointermove={ovMove} onpointerup={() => { if (drag && !drag.moved) player.seekBar(drag.from); drag = null; }} onpointercancel={() => (drag = null)}></canvas>
  {/if}

  <div class="mid">
    <span class="fb {player.feedback?.kind ?? ''}" aria-live="off">{player.feedback?.text ?? (player.waiting && !test ? 'Play the lit keys' : '')}</span>
    <Stage view={test ? 'sheet' : prefs.view} blind={test} />
    {#if player.result && !player.loop}
      {@const r = player.result}{@const bad = worst(r.errs)}
      {#if r.stars >= 2}<Celebrate />{/if}
      <div class="result" role="status">
        <div class="stack">
          <div class="row"><Stars n={r.stars} size={30} /><h2>{verdict(r)}</h2></div>
          {#if r.mode === 'along'}
            <p class="num">{r.hit} of {plural(r.total, 'note')} hit{r.wrong ? `, ${r.wrong} wrong` : ''}. {r.hit ? timing(r) : ''}</p>
          {:else}
            <p class="num">{r.hit} of {plural(r.total, 'step')} without a wrong key.{#if r.mode === 'wait' && r.stars >= 2 && !test}{' '}Play it <b>In time</b> for the third star.{/if}</p>
          {/if}
          {#if after}{@render after(r)}{:else}
            <div class="row">
              {#if bad.length}<button class="go" onclick={() => practiseBars(bad[0] - 1, bad[0] + 1, Math.min(player.speed, 0.8))}>Practise bar {bad[0] + 1}</button>{/if}
              <button class={{ go: !bad.length }} onclick={() => { player.restart(); player.toggle(); }}><RotateCcw size={18} /> Again</button>
              {#if r.mode === 'wait' && !bad.length}<button onclick={() => { player.setMode('along'); player.toggle(); }}>In time</button>{/if}
              <button class="plain" onclick={() => (player.result = null)}>Close</button>
            </div>
          {/if}
        </div>
      </div>
    {/if}
  </div>

  <footer>
    {#if !test}<div class="left">
      <div class="step" role="group" aria-label="Speed"><button class="icon plain" aria-label="Slower" title="Slower (-)" onclick={() => faster(-0.05)}><Minus size={18} /></button><button class="plain num" title="Back to normal speed (0)" onclick={() => (player.speed = 1)}>{Math.round(player.speed * 100)}%</button><button class="icon plain" aria-label="Faster" title="Faster (+)" onclick={() => faster(0.05)}><Plus size={18} /></button></div>
      <Seg label="Hands to practise" value={player.handPick} options={[['L', 'Left'], ['both', 'Both'], ['R', 'Right']] as const} onpick={h => player.setHands(h)} />
      <button class="icon cyc" aria-label="Change the view" onclick={() => { prefs.view = VIEWS[(VIEWS.findIndex(v => v[0] === prefs.view) + 1) % 3][0]; }}><Layers size={20} /></button>
    </div>{/if}
    <div class="transport">
      {#if !test}
        <button class="icon plain" aria-label="Previous bar" title="Previous bar (Shift + left arrow)" onclick={() => player.stepBar(-1)}><ChevronsLeft size={22} /></button>
        <button class="icon plain note" aria-label="Previous note" title="Previous note (left arrow)" onclick={() => player.seek(player.ptr - 1)}><ChevronLeft size={22} /></button>
      {/if}
      <button class="go big" onclick={() => player.toggle()}>
        {#if player.mode === 'free'}<RotateCcw size={22} /> Restart{:else if player.running}<Pause size={22} /> Pause{:else}<Play size={22} fill="currentColor" /> {player.mode === 'demo' ? 'Listen' : 'Play'}{/if}
      </button>
      {#if !test}
        <button class="icon plain note" aria-label="Next note" title="Next note (right arrow)" onclick={() => player.seek(player.ptr + 1)}><ChevronRight size={22} /></button>
        <button class="icon plain" aria-label="Next bar" title="Next bar (Shift + right arrow)" onclick={() => player.stepBar(1)}><ChevronsRight size={22} /></button>
      {/if}
    </div>
    {#if !test}
      <div class="tools">
        <Seg label="View" value={prefs.view} options={VIEWS} onpick={v => (prefs.view = v)} />
        <button class={['icon', { on: player.loop }]} aria-pressed={player.loop} aria-label="Loop" title="Repeat this bar, or the bars chosen in the strip above (Enter)" onclick={() => player.loopHere()}><Repeat size={20} /></button>
        <button class={['icon metro', { on: player.metro }]} aria-pressed={player.metro} aria-label="Metronome" title="Metronome (9)" onclick={() => (player.metro = !player.metro)}><Metronome size={20} /></button>
        <button class="icon moves-b" aria-label="Moves" onclick={() => (movesOpen = true)} title="The hand shifts in this piece, hardest first"><MoveIcon size={20} /></button>
        <button class="icon" aria-label="Quick menu" title="Quick menu (Ctrl+K)" onclick={() => (quick.open = true)}><Zap size={20} /></button>
        <button class="icon" aria-label="Options" title="All options" onclick={() => (options = true)}><Sliders size={20} /></button>
      </div>
    {/if}
  </footer>
</div>

<Dialog bind:open={options} title="Practice options" side>
  <p class="small muted">{MODES.find(m => m[0] === player.mode)?.[2]}</p>
  <section class="panel stack">
    <h3>Tempo</h3>
    <label class="field"><span class="num">Speed: {Math.round(player.speed * 100)}%</span><input type="range" min="0.2" max="1.5" step="0.05" bind:value={player.speed}></label>
    <label class="field">Metronome <input type="checkbox" bind:checked={player.metro}></label>
  </section>
  <section class="panel stack">
    <h3>Which bars</h3>
    <label class="field">Part <select value={part} onchange={e => { const v = e.currentTarget.value; if (v === 'all') player.setRange(0, bars - 1); else if (v !== 'custom') { const [a, b] = v.split(':').map(Number); player.setRange(a, b); } }}>
      <option value="all">Whole piece</option>{#if parts.length > 1}{#each parts as [a, b], i (a)}<option value="{a}:{b}">Part {i + 1} (bars {a + 1} to {b + 1})</option>{/each}{/if}<option value="custom" hidden>Chosen bars</option></select></label>
    <div class="field"><span>From bar, to bar</span><span class="row"><input type="number" aria-label="From bar" min="1" max={bars} value={player.rangeA + 1} onchange={e => player.setRange(+e.currentTarget.value - 1, Math.max(player.rangeB, +e.currentTarget.value - 1))}><input type="number" aria-label="To bar" min="1" max={bars} value={player.rangeB + 1} onchange={e => player.setRange(player.rangeA, +e.currentTarget.value - 1)}></span></div>
    <label class="field">Repeat (loop) <input type="checkbox" bind:checked={player.loop}></label>
    <label class="field"><span>Speed up<br><span class="small muted">Each clean loop goes 5% faster, a messy one slower</span></span><input type="checkbox" checked={player.ramp} onchange={e => { player.ramp = e.currentTarget.checked; if (player.ramp) { player.loop = true; if (player.speed > 0.9) player.speed = 0.6; } }}></label>
    {#if worst(trouble).length}
      <div class="row"><span class="small muted">Trouble spots</span>{#each worst(trouble).slice(0, 5) as b (b)}<button onclick={() => practiseBars(b - 1, b + 1)}>Bar {b + 1}</button>{/each}</div>
    {/if}
  </section>
  <section class="panel stack">
    <h3>Hands</h3>
    <Seg label="Hands to practise" value={player.handPick} options={[['L', 'Left'], ['both', 'Both'], ['R', 'Right']] as const} onpick={h => player.setHands(h)} />
    {#if player.handPick !== 'both'}<label class="field">The other hand is <select value={player.otherPick} onchange={e => player.setHands(player.handPick, e.currentTarget.value as 'show')}><option value="show">shown faintly</option><option value="hide">hidden</option><option value="backing">played by the app</option></select></label>{/if}
    <label class="field"><span>Arrangement<br><span class="small muted">A thinner version to start with</span></span><select value={player.level} onchange={e => player.setLevel(e.currentTarget.value as 'full')}><option value="full">As written</option><option value="light">Lighter chords</option><option value="easy">Melody and bass</option></select></label>
    <div class="field"><span>Octave shift</span><span class="row"><button class="icon" aria-label="Octave down" onclick={() => player.setOctave(player.octShift - 1)}>−</button><b class="num">{player.octShift > 0 ? '+' : ''}{player.octShift}</b><button class="icon" aria-label="Octave up" onclick={() => player.setOctave(player.octShift + 1)}>+</button></span></div>
    {#key player.version}{#each player.score?.tracks ?? [] as t, i (i)}
      <div class="field"><span class="trk">{t.name || 'Track ' + (i + 1)}</span><span class="row">
        <select aria-label="Hand for {t.name}" value={t.hand} onchange={e => player.setTrack(i, e.currentTarget.value as 'R', t.mode)}><option value="R">Right</option><option value="L">Left</option><option value="split">Split</option></select>
        <select aria-label="Role of {t.name}" value={t.mode} onchange={e => player.setTrack(i, t.hand!, e.currentTarget.value as 'play')}><option value="play">Play</option><option value="show">Show</option><option value="hide">Hide</option></select></span></div>
    {/each}{/key}
  </section>
  <section class="panel stack">
    <h3>View</h3>
    <Seg label="View" value={prefs.view} options={[['falling', 'Falling notes'], ['sheet', 'Sheet'], ['both', 'Both']] as const} onpick={v => (prefs.view = v)} />
    <div class="field"><span>Hands on the keyboard</span><HandStyle off /></div>
    <label class="field">Hand position band <input type="checkbox" bind:checked={prefs.ribbon}></label>
    <label class="field">Finger numbers on the sheet <input type="checkbox" bind:checked={prefs.sheetNums}></label>
    <label class="field">Text on notes <select bind:value={prefs.noteText}><option value="fing">Fingers</option><option value="names">Note names</option><option value="none">Nothing</option></select></label>
    <label class="field">Keyboard <select bind:value={prefs.kb}><option value="fit">Whole range</option><option value="follow">Zoomed, follows you</option><option value="zoom">Zoomed, I scroll</option></select></label>
    <label class="field">Keyboard height <select bind:value={prefs.kbSize}><option value="full">Full</option><option value="small">Small</option><option value="mini">Mini</option></select></label>
  </section>
  <div><button onclick={() => player.hearNext()}>Hear the next notes</button></div>
</Dialog>

<Dialog bind:open={movesOpen} title="Moves in this piece" side>
  {#if moves.length}
    <p class="small muted">Where your hand has to change place, hardest first. Pick one to loop it slowly.</p>
    <ul class="moves">
      {#each moves as m (m.hand + m.seg)}
        <li><button onclick={() => practiseMove(m)}>
          <span class="dot {m.hand}"></span>
          <span><b>{describeMove(m)}</b><br><span class="small muted num">{m.hand === 'R' ? 'Right' : 'Left'}, bar {barAt(player.score!, m.t) + 1}: {sayNote(m.from.midi)} with {m.from.f}, then {sayNote(m.to.midi)} with {m.to.f}{m.times > 1 ? ` (${m.times} times)` : ''}</span></span>
        </button></li>
      {/each}
    </ul>
  {:else}<p>Both hands stay in one place for the whole piece. Nothing to practise here.</p>{/if}
  {#if player.score}<Limits score={player.score} {limits} />{/if}
</Dialog>

<style>
  .view { height: 100dvh; display: flex; flex-direction: column; background: var(--bg); padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  header { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 8px; padding: 8px 12px 8px 8px; }
  header > button { grid-area: 1 / 1; justify-self: start; } .title { grid-area: 1 / 1; margin-left: 48px; min-width: 0; display: grid; line-height: 1.3; } .title > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .modes { grid-column: 2; } .right { grid-column: 3; display: flex; justify-content: flex-end; gap: 6px; }
  .fb { position: absolute; z-index: 2; left: 50%; top: 10px; translate: -50% 0; padding: 4px 14px; border-radius: var(--r); background: var(--raise); border: 1px solid var(--line); font-weight: 600; white-space: nowrap; } .fb:empty { display: none; } .fb.good { color: var(--ok); } .fb.bad { color: var(--bad); } .fb.early, .fb.late { color: var(--right); }
  .ov { height: 44px; width: 100%; cursor: pointer; touch-action: none; flex: none; }
  .mid { flex: 1; min-height: 0; display: flex; position: relative; }
  .mid > :global(.stage) { width: 100%; }
  .result { position: absolute; inset: 0; display: grid; place-items: center; background: rgb(3 4 10 / .72); padding: 14px; z-index: 5; }
  .result > div { background: var(--raise); border: 1px solid var(--edge); border-radius: 12px; padding: 24px; max-width: 500px; } .result h2 { font-size: 1.4rem; }
  footer { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 8px 14px; padding: 10px 12px; border-top: 1px solid var(--line); }
  .transport, .tools { display: flex; align-items: center; gap: 6px; } .tools { justify-content: flex-end; } .transport { grid-column: 2; }
  .transport .big { min-width: 8.4em; }
  .left { display: flex; align-items: center; gap: 10px; min-width: 0; } .step { display: flex; align-items: center; background: var(--soft); border-radius: var(--r); } .step .num { min-width: 3.6em; padding: 0; } .step .icon { width: 36px; } .cyc { display: none; }
  footer :global(.seg button) { padding-inline: 11px; font-size: .875rem; }
  .trk { overflow: hidden; text-overflow: ellipsis; max-width: 11em; white-space: nowrap; }
  .moves { display: grid; } .moves li { border-top: 1px solid var(--line); } .moves button { width: 100%; border: 0; background: none; justify-content: flex-start; text-align: left; white-space: normal; font-weight: 400; line-height: 1.35; padding: 10px 0; } .moves button:hover b { text-decoration: underline; }
  @media (max-width: 1180px) { .moves-b, .metro { display: none; } footer :global(.seg button) { padding-inline: 8px; } }
  @media (max-width: 860px) {
    header { grid-template-columns: minmax(0, 1fr) auto; row-gap: 8px; } .right { grid-column: 2; } .modes { grid-area: 2 / 1 / 3 / 3; display: grid; } .modes :global(.seg button) { flex: 1; padding-inline: 2px; font-size: .875rem; }
    footer { display: flex; flex-wrap: wrap; justify-content: space-between; } .left { order: 3; width: 100%; justify-content: space-between; }
  }
  @media (max-width: 600px) {
    .note, .fs { display: none; } .cyc { display: inline-flex; } .tools { gap: 6px; } .tools > :global(.seg) { display: none; } footer { padding-inline: 8px; gap: 8px; } .transport .big { min-width: 0; padding-inline: 16px; } .transport .icon { width: 34px; } .ov { height: 32px; }
  }
  @media (max-height: 480px) {
    header { padding-block: 2px; grid-template-columns: minmax(0, 1fr) auto auto; } .modes { grid-area: 1 / 2; } .modes :global(.seg button) { padding-inline: 9px; min-height: 30px; } .right { grid-column: 3; } footer { display: flex; justify-content: space-between; padding: 3px 10px; } .ov, .note { display: none; } .left { order: 0; width: auto; } .left > :global(.seg), .tools > :global(.seg) { display: none; }
    .title span { display: none; } .transport .big { min-height: 38px; font-size: 1rem; min-width: 0; }
  }
</style>