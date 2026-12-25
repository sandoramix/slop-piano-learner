<script lang="ts">
  // Sheet music. Lines are engraved when they come near the screen; after that only classes change.
  import type { Engraver, Placed } from '../lib/engrave';
  import { player } from '../lib/player.svelte';
  import { prefs } from '../lib/store.svelte';
  import type { Note, Score } from '../lib/score';
  import type { Hand } from '../lib/util';

  interface Props { score: Score; version?: number; live?: boolean; scale?: number; fingers?: boolean; staves?: Hand[]; onbar?: (i: number) => void }
  let { score, version = 0, live = false, scale = 0, fingers = false, staves, onbar }: Props = $props();

  let box: HTMLDivElement, width = $state(0), lines = $state.raw<[number, number][]>([]), height = $state(0), s = $state(1);
  let following = $state(true), failed = $state(false);
  let en: Engraver | null = null; const placed = new Map<number, Placed>();
  let lastCur: Note[] = [], cursor = $state.raw<{ line: number; x: number } | null>(null), states = new Map<Note, string>();

  $effect(() => {
    void version; const w = width - 22, sc = score, opt = { fingers, clef: prefs.clef, color: 'currentColor', staves };
    if (w < 40) return;
    let gone = false;
    import('../lib/engrave').then(async m => {
      await m.fontsReady(); if (gone) return;
      placed.clear(); states.clear(); lastCur = []; cursor = null;
      en = new m.Engraver(sc, opt); s = scale || (w < 520 ? 0.8 : w < 900 ? 0.95 : 1.1); height = en.height * s;
      lines = en.lines(w / s - 12); failed = false;
    }).catch(e => { console.error(e); failed = true; });
    return () => { gone = true; };
  });
  function line(el: HTMLDivElement, i: number) {
    const e = en!, r = lines[i], w = width - 22, sc = s;
    const io = new IntersectionObserver(es => {
      if (!es.some(x => x.isIntersecting)) return;
      io.disconnect(); placed.set(i, e.draw(el, r, w, sc)); states.clear(); lastCur = [];
    }, { root: live ? box : null, rootMargin: '400px' });
    io.observe(el);
    return { destroy: () => io.disconnect() };
  }
  // light up what is being played
  $effect(() => {
    if (!live) return;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const cur = player.current(), changed = cur.length !== lastCur.length || cur.some((n, i) => n !== lastCur[i]);
      if (!changed && player.running === false && states.size) return;
      placed.forEach(p => p.heads.forEach((els, n) => {
        const role = player.role(n), c = cur.includes(n) ? 'now ' + n.hand : n.state === 1 && player.mode !== 'demo' ? 'hit' : n.state === 2 ? 'miss' : role !== 'play' ? 'dim' : '';
        if (states.get(n) !== c) { states.set(n, c); els.forEach(e => e.setAttribute('class', 'vf-notehead ' + c)); }
      }));
      if (!changed) return;
      lastCur = cur; const n = cur[0]; if (!n) return;
      const li = lines.findIndex(([a, b]) => player.bar >= a && player.bar <= b); if (li < 0) return;
      const x = placed.get(li)?.xOf.get(n); cursor = x === undefined ? null : { line: li, x };
      if (following) { const want = Math.max(0, li * height - Math.max(0, box.clientHeight - height) * 0.3); if (Math.abs(box.scrollTop - want) > 4) box.scrollTo({ top: want, behavior: prefs.calm ? 'auto' : 'smooth' }); }
    };
    tick(); return () => cancelAnimationFrame(raf);
  });
  $effect(() => { if (player.running) following = true; });
  const byHand = () => { if (live && box.scrollHeight > box.clientHeight + 2) following = false; };
  function tap(e: MouseEvent, i: number) {
    const x = e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left, b = placed.get(i)?.bars.find(([a, z]) => x >= a && x < z);
    if (b) onbar?.(b[2]);
  }
</script>

<div class={['sheet', { live }]} bind:this={box} bind:clientWidth={width} onwheel={byHand} ontouchmove={byHand}>
  {#if failed}<p class="fail">The sheet music could not be loaded. Check your connection and reload the page.</p>{/if}
  {#each lines as r, i (r[0] + ':' + r[1] + ':' + width + ':' + version + ':' + fingers + ':' + prefs.clef)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class={['line', { tap: !!onbar }]} style:height="{height}px" onclick={e => tap(e, i)}>
      {#if cursor?.line === i}<i style:left="{cursor.x}px"></i>{/if}
      <div use:line={i}></div>
    </div>
  {/each}
</div>
{#if live && !following}
  <button class="follow" onclick={() => { following = true; lastCur = []; }}>Back to current bar</button>
{/if}

<style>
  .sheet { color: var(--ink); width: 100%; }
  .live { height: 100%; overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: thin; }
  .line { position: relative; margin-left: 16px; }
  .tap { cursor: pointer; }
  i { position: absolute; top: 6%; bottom: 4%; width: 26px; margin-left: -13px; border-radius: 8px; background: var(--mark); opacity: .28; }
  .fail { padding: 16px; color: var(--muted); }
  .follow { position: absolute; right: 14px; bottom: 10px; z-index: 2; }
  .sheet :global(svg) { display: block; position: relative; overflow: visible; }
  .sheet :global(.vf-stem), .sheet :global(.vf-stavenote > path) { stroke: currentColor; }   /* stems and ledger lines: VexFlow hard-codes black */
  .sheet :global(.now.R) { fill: var(--right-ink); color: var(--right-ink); }
  .sheet :global(.now.L) { fill: var(--left-ink); color: var(--left-ink); }
  .sheet :global(.now text), .sheet :global(.hit text), .sheet :global(.miss text) { fill: inherit; }
  .sheet :global(.hit) { fill: var(--ok); }
  .sheet :global(.miss) { fill: var(--bad); }
  .sheet :global(.dim) { opacity: .4; }
</style>
