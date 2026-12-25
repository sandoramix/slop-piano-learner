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
  import { listen } from './lib/listen.svelte';
  import { untrack } from 'svelte';
  import { addPractice, importFile, isNew, loadSongIndex } from './lib/store.svelte';
  import { AUTHOR_URL, checkForUpdate, inAndroidApp, installUpdate, update } from './lib/updater.svelte';
  import InputButton from './ui/InputButton.svelte';
  import Search from '@lucide/svelte/icons/search';
  import Aurora from './ui/Aurora.svelte';
  import Quick from './ui/Quick.svelte';
  import { quick } from './lib/quick.svelte';
  import Welcome from './pages/Welcome.svelte';
  import Today from './pages/Today.svelte';
  import Learn from './pages/Learn.svelte';
  import Lesson from './pages/Lesson.svelte';
  import Songs from './pages/Songs.svelte';
  import Play from './pages/Play.svelte';
  import Practice from './pages/Practice.svelte';
  import Drill from './pages/Drill.svelte';
  import Progress from './pages/Progress.svelte';
  import SettingsPage from './pages/Settings.svelte';

  if (location.hash.length < 3 && isNew()) history.replaceState(null, '', href('welcome'));   // first visit
  initRouter(); initDevice(); initTyping(); void input.init(); void loadSongIndex();
  if (inAndroidApp()) setTimeout(checkForUpdate, 3000);

  const NAV = [['today', 'Today', CalendarDays], ['learn', 'Course', GraduationCap], ['songs', 'Songs', Music], ['practice', 'Exercises', Dumbbell], ['progress', 'Progress', ChartNoAxesColumn]] as const;
  $effect(() => { void route.page; untrack(() => listen.stop()); });
  const immersive = $derived(route.page === 'welcome' || route.page === 'play' || route.page === 'lesson' || route.page === 'drill');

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

<div class={['app', { immersive }]}>
{#if !immersive || route.page === 'welcome'}<Aurora />{/if}
{#if !immersive}
  <aside>
    <a class="brand" title="What is this?" href={href('welcome')}><img src="./icon.svg" alt="" width="30" height="30"><span>Piano Practice</span></a>
    <button class="find" onclick={() => (quick.open = true)} aria-label="Quick menu"><Search size={18} /><span>Search</span><kbd>Ctrl K</kbd></button>
    <nav aria-label="Main">{#each NAV as [p, name, Icon] (p)}<a href={href(p)} aria-current={route.page === p ? 'page' : undefined}><Icon size={20} /><span>{name}</span></a>{/each}</nav>
    <div class="foot"><InputButton /><a class="set" href={href('settings')} aria-current={route.page === 'settings' ? 'page' : undefined}><Settings size={20} /> Settings</a>
      <p class="by small muted">Built by <a href={AUTHOR_URL} target="_blank" rel="noopener author">sandoramix</a></p></div>
  </aside>
{/if}
<main>
  {#if route.page === 'welcome'}<Welcome />
  {:else if route.page === 'learn'}<Learn />
  {:else if route.page === 'lesson'}{#key route.arg}<Lesson id={route.arg} />{/key}
  {:else if route.page === 'songs'}<Songs />
  {:else if route.page === 'play'}{#key route.arg}<Play id={route.arg} />{/key}
  {:else if route.page === 'practice'}<Practice />
  {:else if route.page === 'drill'}{#key route.arg}<Drill arg={route.arg} />{/key}
  {:else if route.page === 'progress'}<Progress />
  {:else if route.page === 'settings'}<SettingsPage />
  {:else}<Today />{/if}
</main>
</div>

<Quick />
{#if over}<div class="drop">Drop a MusicXML or MIDI file to add it</div>{/if}
{#if dropError}<div class="toast" role="alert"><span>{dropError}</span><button onclick={() => (dropError = '')}>Close</button></div>{/if}
{#if update.tag && !update.hidden}
  <div class="toast"><span>{update.message || (update.ready ? `Version ${update.tag} is ready to install.` : `Version ${update.tag} is available.`)}</span>
    <button class="go" disabled={update.busy} onclick={installUpdate}>{update.ready ? 'Install' : 'Update'}</button><button onclick={() => (update.hidden = true)}>Later</button></div>
{/if}

<style>
  .app:not(.immersive) { display: grid; grid-template-columns: var(--side) minmax(0, 1fr); }
  aside { height: 100dvh; position: sticky; top: 0; display: flex; flex-direction: column; gap: 18px; padding: 20px 12px 16px; border-right: 1px solid var(--line); }
  .brand { display: flex; align-items: center; gap: 10px; padding: 5px 10px; font-weight: 650; text-decoration: none; } .brand img { border-radius: 7px; }
  .find { justify-content: flex-start; color: var(--muted); font-weight: 450; padding: 0 10px; } .find kbd { margin-left: auto; }
  nav { display: grid; gap: 2px; flex: 1; align-content: start; }
  nav a, .set { display: flex; align-items: center; gap: 12px; padding: 9px 10px; border-radius: var(--r); text-decoration: none; font-weight: 550; color: var(--muted); }
  nav a:hover, .set:hover { color: var(--ink); } nav a[aria-current], .set[aria-current] { color: var(--ink); background: linear-gradient(100deg, var(--pick), var(--soft)); box-shadow: var(--halo); } nav a[aria-current] :global(svg), .set[aria-current] :global(svg) { color: var(--right-ink); }
  .foot { display: grid; gap: 6px; } .by { padding: 6px 10px 0; } .by a { color: var(--ink); }
  :global(.group) { font-size: .875rem; font-weight: 550; color: var(--muted); padding: 20px 12px 6px; }
  .drop { position: fixed; inset: 12px; border: 3px dashed var(--ink); border-radius: 12px; background: color-mix(in srgb, var(--bg) 90%, transparent); display: grid; place-items: center; font-size: 1.4rem; font-weight: 650; z-index: 99; pointer-events: none; text-align: center; padding: 20px; }
  .toast { position: fixed; left: 50%; translate: -50% 0; bottom: calc(18px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 10px; background: var(--surface); padding: 10px 12px 10px 18px; border-radius: 12px; box-shadow: var(--shadow); z-index: 60; max-width: calc(100vw - 24px); }
  @media (max-width: 1100px) { .app { --side: 76px; } .brand span, .by, .find span, .find kbd { display: none; } .find { justify-content: center; } .brand { padding: 5px 11px; } nav a, .set { flex-direction: column; gap: 2px; font-size: .75rem; padding: 8px 2px; } aside { padding-inline: 6px; } .foot :global(button) { width: 100%; padding: 0; } .foot :global(.t) { display: none; } }
  @media (max-height: 480px) { .brand, .find { display: none; } aside { padding-block: 6px; gap: 4px; overflow-y: auto; } nav a, .set { padding: 4px 2px; } .foot { gap: 2px; } }
  @media (max-width: 640px), (max-width: 860px) and (min-height: 481px) {
    .app:not(.immersive) { display: block; padding-bottom: calc(64px + env(safe-area-inset-bottom)); } .brand, .foot, .find { display: none; }
    aside { position: fixed; inset: auto 0 0; z-index: 20; height: auto; background: var(--surface); border: 0; border-top: 1px solid var(--line); padding: 5px 6px calc(5px + env(safe-area-inset-bottom)); }
    nav { display: flex; } nav a { flex: 1; } nav a[aria-current] { background: none; box-shadow: none; } .toast { bottom: calc(80px + env(safe-area-inset-bottom)); }
  }
</style>