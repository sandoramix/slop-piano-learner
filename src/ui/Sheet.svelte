<script lang="ts">
  // Sheet music. Lines are engraved when they come near the screen; after that only classes change.
  import type { Engraver, Layout, Placed } from '../lib/engrave';
  import { player } from '../lib/player.svelte';
  import { prefs } from '../lib/store.svelte';
  import type { Note, Score } from '../lib/score';
  import type { Hand } from '../lib/util';

  /** max = use at most this many pixels, in whole lines; without it a live sheet fills its box */
  interface Props { score: Score; version?: number; live?: boolean; scale?: number; fingers?: boolean; staves?: Hand[]; max?: number; onnote?: (n: Note) => void }
  let { score, version = 0, live = false, scale = 0, fingers = false, staves, max = 0, onnote }: Props = $props();

  interface Plan { lines: [number, number][]; lay: Layout[]; s: number; row: number; rows: number; id: number }
  let box: HTMLDivElement, width = $state(0), boxH = $state(0), plan = $state.raw<Plan>({ lines: [], lay: [], s: 1, row: 0, rows: 1, id: 0 });
  let following = $state(true), failed = $state(false);
  let en: Engraver | null = null; const placed = new Map<number, Placed>();
  let lastCur: Note[] = [], cursor = $state.raw<{ line: number; x: number } | null>(null), states = new Map<Note, string>();
  const room = $derived(live ? Math.round(max || boxH) : 0);

  $effect(() => {
    void version; const w = width - 22, H = room, sc = score, opt = { fingers, clef: prefs.clef, color: 'currentColor', staves };
    if (w < 40 || (live && H < 40)) return;
    let gone = false;
    import('../lib/engrave').then(async m => {
      await m.fontsReady(); if (gone) return;
      const e = new m.Engraver(sc, opt); let s = scale || (w < 520 ? 0.8 : w < 900 ? 0.95 : 1.1), lines: [number, number][] = [], lay: Layout[] = [], tall = 0;
      // both staves must be visible at once: when a line is taller than the box, draw everything smaller
      for (let k = 0; k < 6; k++) { lines = e.lines(w / s - 12); lay = lines.map(r => e.layout(r)); tall = Math.max(...lay.map(l => l.height)) * s; if (!live || tall <= H || s <= 0.5) break; s = Math.max(0.5, s * Math.min(0.96, H / tall)); }
      if (live && !max && lines.length > 1) {                              // a slightly smaller size is worth it when one more whole line then fits
        const fit = (z: number) => { const ls = e.lines(w / z - 12); let t = 0, n = 0; for (const r of ls) { t += e.layout(r).height * z; if (t > H) break; n++; } return n === ls.length ? 99 : n; };
        let best = s, most = fit(s); for (const k of [0.92, 0.84, 0.77]) { const n = fit(s * k); if (n > most) { most = n; best = s * k; break; } }
        if (best !== s) { s = best; lines = e.lines(w / s - 12); lay = lines.map(r => e.layout(r)); tall = Math.max(...lay.map(l => l.height)) * s; }
      }
      const rows = live ? Math.max(1, Math.min(lines.length, max ? 2 : 99, Math.floor(H / tall))) : 1;
      placed.clear(); states.clear(); lastCur = []; cursor = null; en = e; failed = false;
      plan = { lines, lay, s, rows, row: max ? tall : 0, id: plan.id + 1 }; view = 0;
    }).catch(e => { console.error(e); failed = true; });
    return () => { gone = true; };
  });
  const rowH = (i: number) => plan.row || plan.lay[i].height * plan.s;
  let view = $state(0);
  /** Half a line is no use (the left hand would be missing), so lines cut off at an edge fade away. */
  const whole = $derived.by(() => { let y = 0; return plan.lay.map((_, i) => { const a = y; y += rowH(i); return !live || y - a > boxH || (a >= view - 3 && y <= view + boxH + 3); }); });
  /** The line's layout, centred in its row. */
  const placeIn = (i: number): Layout => { const l = plan.lay[i]; return { ...l, top: l.top + (rowH(i) / plan.s - l.height) / 2 }; };
  function line(el: HTMLDivElement, i: number) {
    const e = en!, r = plan.lines[i], w = width - 22, sc = plan.s, lay = placeIn(i), h = rowH(i);
    const io = new IntersectionObserver(es => {
      if (!es.some(x => x.isIntersecting)) return;
      io.disconnect(); placed.set(i, e.draw(el, r, w, sc, lay, h)); states.clear(); lastCur = [];
    }, { root: live ? box : null, rootMargin: '400px' });
    io.observe(el);
    return { destroy: () => io.disconnect() };
  }  // light up what is being played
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
      const li = plan.lines.findIndex(([a, b]) => player.bar >= a && player.bar <= b); if (li < 0) return;
      const x = placed.get(li)?.xOf.get(n); cursor = x === undefined ? null : { line: li, x };
      if (!following) return;
      // turn the page before the last visible line is played, so the next one can always be read ahead
      const y = (i: number) => { let t = 0; for (let j = 0; j < i; j++) t += rowH(j); return t; }, top = y(li), next = Math.min(li + 1, plan.lines.length - 1), from = box.scrollTop, H = box.clientHeight;
      const readable = y(next) + rowH(next) <= from + H + 2 || rowH(li) + rowH(next) > H;
      if (top < from - 2 || top + rowH(li) > from + H + 2 || !readable) box.scrollTo({ top, behavior: prefs.calm ? 'auto' : 'smooth' });
    };
    tick(); return () => cancelAnimationFrame(raf);
  });
  $effect(() => { if (player.running) following = true; });
  const byHand = () => { if (live && box.scrollHeight > box.clientHeight + 2) following = false; };
  /** A click goes to the nearest note. */
  function tap(e: MouseEvent, i: number) {
    const x = e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left; let best: Note | null = null, d = Infinity;
    placed.get(i)?.xOf.forEach((nx, n) => { if (Math.abs(nx - x) < d && player.role(n) === 'play') { d = Math.abs(nx - x); best = n; } });
    if (best) { following = true; onnote?.(best); }
  }
</script>

<div class={['sheet', { live, own: !!max }]} style:height={max ? plan.rows * plan.row + 'px' : undefined} bind:this={box} bind:clientWidth={width} bind:clientHeight={boxH} onscroll={() => (view = box.scrollTop)} onwheel={byHand} ontouchmove={byHand}>
  {#if failed}<p class="fail">The sheet music could not be loaded. Check your connection and reload the page.</p>{/if}
  {#each plan.lines as r, i (plan.id + ':' + r[0])}
    {@const l = placeIn(i)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class={['line', { tap: !!onnote, cut: !whole[i] }]} style:height="{rowH(i)}px" onclick={e => onnote && tap(e, i)}>
      {#if cursor?.line === i}<i style:left="{cursor.x}px" style:top="{(l.top - 14) * plan.s}px" style:height="{(l.gap + 68) * plan.s}px"></i>{/if}
      <div use:line={i}></div>
    </div>
  {/each}
</div>{#if live && !following}
  <button class="follow" onclick={() => { following = true; lastCur = []; }}>Back to current bar</button>
{/if}

<style>
  .sheet { color: var(--ink); width: 100%; }
  .live { height: 100%; overflow: hidden auto; scroll-snap-type: y proximity; overscroll-behavior: contain; scrollbar-width: thin; }
  .line { position: relative; margin-left: 16px; scroll-snap-align: start; } .own { scrollbar-width: none; } .cut { opacity: .06; }
  .tap { cursor: pointer; }
  i { position: absolute; width: 26px; margin-left: -13px; border-radius: 8px; background: var(--mark); opacity: .28; }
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
