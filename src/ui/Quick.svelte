<script lang="ts">
  // Quick menu, opened with Ctrl+K, "/" or its button. Actions of the current page come first.
  import { DRILLS } from '../lib/catalog';
  import { LESSONS } from '../lib/curriculum';
  import { songTitle, tell } from '../lib/names.svelte';
  import { quick, type Act } from '../lib/quick.svelte';
  import { go } from '../lib/nav';
  import { allSongs } from '../lib/store.svelte';

  interface Item extends Act { kind: string }
  let el: HTMLDialogElement, input = $state<HTMLInputElement>(), list = $state<HTMLElement>(), q = $state(''), at = $state(0);
  const touch = matchMedia('(pointer: coarse)');
  const items = $derived.by((): Item[] => {
    if (!quick.open) return [];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), fits = (s: string) => words.every(w => s.toLowerCase().includes(w));
    const acts = quick.acts().map(a => ({ ...a, kind: 'Now' }));
    const all: Item[] = [...acts,
      ...[['today', 'Today'], ['learn', 'Course'], ['songs', 'Songs'], ['practice', 'Exercises'], ['progress', 'Progress'], ['settings', 'Settings'], ['welcome', 'What is this app']].map(([p, name]) => ({ id: 'p' + p, name, kind: 'Go to', run: () => go(p) }))];
    if (!words.length) return all;
    all.push(...allSongs().map(s => ({ id: s.id, name: songTitle(s.id) + (s.credit ? ` · ${s.credit}` : ''), kind: 'Song', run: () => go('play', s.id) })),
      ...LESSONS.map(l => ({ id: 'l' + l.id, name: tell(l.title), kind: 'Lesson', run: () => go('lesson', l.id) })),
      ...DRILLS.map(d => ({ id: 'd' + d.id, name: d.title, kind: 'Exercise', run: () => go('drill', d.id) })));
    return all.filter(i => fits(i.kind + ' ' + i.name)).slice(0, 40);
  });
  $effect(() => { if (quick.open && !el.open) { q = ''; at = 0; el.showModal(); if (!touch.matches) input?.focus(); } else if (!quick.open && el.open) el.close(); });
  $effect(() => { void q; at = 0; });
  $effect(() => { list?.children[at]?.scrollIntoView({ block: 'nearest' }); });
  function run(i?: Item) { if (!i) return; quick.open = false; i.run(); }
  function keys(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); }
    else if (e.key === 'Enter') { e.preventDefault(); run(items[at]); }
  }
  function open(e: KeyboardEvent) {
    const k = (e.ctrlKey || e.metaKey) && e.code === 'KeyK', slash = e.key === '/' && !(e.target as HTMLElement).matches('input, textarea, select');
    if (!k && !slash) return; if (!quick.open && document.querySelector('dialog[open]')) return;
    e.preventDefault(); quick.open = k ? !quick.open : true;
  }
</script>
<svelte:window onkeydown={open} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class={{ lacquer: quick.acts().length > 0 }} bind:this={el} aria-label="Quick menu" onclose={() => (quick.open = false)} onclick={e => { if (e.target === el) quick.open = false; }}>
  <div class="box">
    <input type="search" bind:this={input} bind:value={q} onkeydown={keys} placeholder="Find an action, song or lesson" aria-label="Find an action, song or lesson" autocomplete="off">
    <ul bind:this={list}>
      {#each items as i, k (i.kind + i.id)}
        <li><button class={{ at: k === at }} onpointermove={() => (at = k)} onclick={() => run(i)}><span class="nm">{i.name}</span>{#if i.on}<span class="yes">On</span>{/if}<span class="small muted">{#if i.key}<kbd>{i.key}</kbd>{:else if i.kind !== 'Now'}{i.kind}{/if}</span></button></li>
      {:else}<li class="muted none">Nothing matches.</li>{/each}
    </ul>
  </div>
</dialog>

<style>
  dialog { border: 1px solid var(--edge); padding: 0; background: var(--raise); color: var(--ink); border-radius: 14px; width: min(560px, calc(100vw - 20px)); margin: 9dvh auto auto; box-shadow: var(--shadow); overflow: hidden; }
  dialog::backdrop { background: rgb(3 4 10 / .72); }
  .box { display: flex; flex-direction: column; max-height: min(72dvh, 560px); }
  input { border: 0; border-bottom: 1px solid var(--line); border-radius: 0; padding: 16px 18px; font-size: 1.0625rem; width: 100%; background: none; } input:focus { outline: none; }
  ul { overflow-y: auto; padding: 6px; overscroll-behavior: contain; }
  button { width: 100%; border: 0; background: none; display: flex; align-items: center; gap: 12px; text-align: left; font-weight: 500; padding: 9px 12px; min-height: 42px; } .at, .at:hover:not(:disabled) { background: var(--pick); }
  .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .yes { color: var(--ok); font-size: .875rem; font-weight: 600; } .none { padding: 14px; }
</style>