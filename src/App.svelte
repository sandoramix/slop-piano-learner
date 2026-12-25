<script lang="ts">
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import ChartNoAxesColumn from '@lucide/svelte/icons/chart-no-axes-column';
  import Dumbbell from '@lucide/svelte/icons/dumbbell';
  import GraduationCap from '@lucide/svelte/icons/graduation-cap';
  import Music from '@lucide/svelte/icons/music';
  import Settings from '@lucide/svelte/icons/settings';
  import { initTyping, input } from './lib/input.svelte';
  import { initDevice } from './lib/device.svelte';
  import { initRouter, go, href, route } from './lib/router.svelte';
  import { player } from './lib/player.svelte';
  import { addPractice, importFile, loadSongIndex } from './lib/store.svelte';
  import { checkForUpdate, inAndroidApp, installUpdate, update } from './lib/updater.svelte';
  import InputButton from './ui/InputButton.svelte';
  import Today from './pages/Today.svelte';
  import Learn from './pages/Learn.svelte';
  import Lesson from './pages/Lesson.svelte';
  import Songs from './pages/Songs.svelte';
  import Play from './pages/Play.svelte';
  import Practice from './pages/Practice.svelte';
  import Drill from './pages/Drill.svelte';
  import Progress from './pages/Progress.svelte';
  import SettingsPage from './pages/Settings.svelte';

  initRouter(); initDevice(); initTyping(); void input.init(); void loadSongIndex();
  if (inAndroidApp()) setTimeout(checkForUpdate, 3000);

  const NAV = [['today', 'Today', CalendarDays], ['learn', 'Learn', GraduationCap], ['songs', 'Songs', Music], ['practice', 'Practice', Dumbbell], ['progress', 'Progress', ChartNoAxesColumn]] as const;
  const immersive = $derived(route.page === 'play' || route.page === 'lesson' || route.page === 'drill');

  // practice time: only while something is being played
  $effect(() => {
    let sec = 0;
    const id = setInterval(() => {
      const busy = (player.running && player.mode !== 'demo') || performance.now() - input.lastPlayed < 12000;
      if (busy && input.lastPlayed) sec++;
      if (sec >= 5 || (!busy && sec)) { addPractice(sec, input.presses); sec = 0; input.presses = 0; }
    }, 1000);
    return () => clearInterval(id);
  });

  let over = $state(0), dropError = $state('');
  async function drop(e: DragEvent) {
    e.preventDefault(); over = 0; const f = e.dataTransfer?.files[0]; if (!f) return;
    try { go('play', await importFile(f)); } catch (x: any) { dropError = `“${f.name}” could not be imported. ${x.message}`; }
  }
</script>

<svelte:window ondragenter={e => { e.preventDefault(); over++; }} ondragleave={() => (over = Math.max(0, over - 1))} ondragover={e => e.preventDefault()} ondrop={drop} />

{#if !immersive}
  <header>
    <a class="brand" href={href('today')}><img src="./icon.svg" alt="" width="34" height="34"> Piano Practice</a>
    <nav aria-label="Main">{#each NAV as [p, name, Icon] (p)}<a href={href(p)} aria-current={route.page === p ? 'page' : undefined}><Icon size={22} /><span>{name}</span></a>{/each}</nav>
    <div class="row right"><InputButton /><a class="btn icon plain" href={href('settings')} aria-label="Settings" aria-current={route.page === 'settings' ? 'page' : undefined}><Settings size={22} /></a></div>
  </header>
{/if}
<main class={{ immersive }}>
  {#if route.page === 'learn'}<Learn />
  {:else if route.page === 'lesson'}{#key route.arg}<Lesson id={route.arg} />{/key}
  {:else if route.page === 'songs'}<Songs />
  {:else if route.page === 'play'}{#key route.arg}<Play id={route.arg} />{/key}
  {:else if route.page === 'practice'}<Practice />
  {:else if route.page === 'drill'}{#key route.arg}<Drill arg={route.arg} />{/key}
  {:else if route.page === 'progress'}<Progress />
  {:else if route.page === 'settings'}<SettingsPage />
  {:else}<Today />{/if}
</main>

{#if over}<div class="drop">Drop a MusicXML or MIDI file to add it</div>{/if}
{#if dropError}<div class="toast" role="alert"><span>{dropError}</span><button onclick={() => (dropError = '')}>Close</button></div>{/if}
{#if update.tag && !update.hidden}
  <div class="toast"><span>{update.message || (update.ready ? `Version ${update.tag} is ready to install.` : `Version ${update.tag} is available.`)}</span>
    <button class="go" disabled={update.busy} onclick={installUpdate}>{update.ready ? 'Install' : 'Update'}</button><button onclick={() => (update.hidden = true)}>Later</button></div>
{/if}

<style>
  header { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; padding: calc(10px + env(safe-area-inset-top)) var(--pad) 10px; max-width: 1240px; margin: 0 auto; }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 750; text-decoration: none; white-space: nowrap; } .brand img { border-radius: 9px; }
  .right { justify-content: flex-end; flex-wrap: nowrap; }
  nav { display: flex; gap: 2px; }
  nav a { display: flex; align-items: center; gap: 7px; padding: 8px 13px; border-radius: var(--r); text-decoration: none; font-weight: 600; color: var(--muted); }
  nav a:hover { color: var(--ink); } nav a[aria-current] { color: var(--on-go); background: var(--go); }
  main:not(.immersive) { padding-bottom: 40px; }
  .drop { position: fixed; inset: 12px; border: 4px dashed var(--go); border-radius: 18px; background: color-mix(in srgb, var(--bg) 88%, transparent); display: grid; place-items: center; font-size: 1.5rem; font-weight: 700; z-index: 99; pointer-events: none; text-align: center; padding: 20px; }
  .toast { position: fixed; left: 50%; translate: -50% 0; bottom: calc(18px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 10px; background: var(--surface); padding: 10px 12px 10px 18px; border-radius: 14px; box-shadow: var(--shadow); z-index: 60; max-width: calc(100vw - 24px); }
  @media (max-width: 1000px) { nav a { padding-inline: 10px; } nav :global(svg) { display: none; } }
  @media (max-width: 800px) {
    header { grid-template-columns: 1fr auto; }
    nav { position: fixed; inset: auto 0 0; z-index: 20; background: var(--surface); border-top: 1px solid var(--line); padding: 6px 6px calc(6px + env(safe-area-inset-bottom)); justify-content: space-around; }
    nav a { flex: 1; flex-direction: column; gap: 1px; font-size: .8rem; padding: 5px 2px; } nav :global(svg) { display: block; }
    nav a[aria-current] { background: none; color: var(--go); }
    main:not(.immersive) { padding-bottom: 90px; } .toast { bottom: calc(80px + env(safe-area-inset-bottom)); }
  }
</style>
