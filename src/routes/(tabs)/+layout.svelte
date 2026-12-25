<script lang="ts">
  // The five tabs and the settings: navigation at the side, or along the bottom on a phone.
  import type { Snippet } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import { asset } from '$app/paths';
  import { page } from '$app/state';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import ChartNoAxesColumn from '@lucide/svelte/icons/chart-no-axes-column';
  import Dumbbell from '@lucide/svelte/icons/dumbbell';
  import GraduationCap from '@lucide/svelte/icons/graduation-cap';
  import Music from '@lucide/svelte/icons/music';
  import Search from '@lucide/svelte/icons/search';
  import Settings from '@lucide/svelte/icons/settings';
  import { href, list } from '#lib/nav.ts';
  import { quick } from '#lib/quick.svelte.ts';
  import { AUTHOR_URL } from '#lib/updater.svelte.ts';
  import Aurora from '#ui/Aurora.svelte';
  import InputButton from '#ui/InputButton.svelte';
  let { children }: { children: Snippet } = $props();
  const NAV = [['today', 'Today', CalendarDays], ['learn', 'Course', GraduationCap], ['songs', 'Songs', Music], ['practice', 'Exercises', Dumbbell], ['progress', 'Progress', ChartNoAxesColumn]] as const;
  const at = $derived(page.route.id?.split('/')[2]);
  afterNavigate(({ to }) => { if (to?.route.id?.startsWith('/(tabs)/')) list.last = to.url.pathname; });
</script>
<Aurora />
<div class="app">
  <aside>
    <a class="brand" title="What is this?" href={href('welcome')}><img src={asset('icon.svg')} alt="" width="30" height="30"><span>Piano Practice</span></a>
    <button class="find" onclick={() => (quick.open = true)} aria-label="Quick menu"><Search size={18} /><span>Search</span><kbd>Ctrl K</kbd></button>
    <nav aria-label="Main">{#each NAV as [p, name, Icon] (p)}<a href={href(p)} aria-current={at === p ? 'page' : undefined}><Icon size={20} /><span>{name}</span></a>{/each}</nav>
    <div class="foot"><InputButton /><a class="set" href={href('settings')} aria-current={at === 'settings' ? 'page' : undefined}><Settings size={20} /> Settings</a>
      <p class="by small muted">Built by <a href={AUTHOR_URL} target="_blank" rel="noopener author">sandoramix</a></p></div>
  </aside>
  <main>{@render children()}</main>
</div>

<style>
  .app { display: grid; grid-template-columns: var(--side) minmax(0, 1fr); }
  aside { height: 100dvh; position: sticky; top: 0; display: flex; flex-direction: column; gap: 18px; padding: 20px 12px 16px; border-right: 1px solid var(--line); }
  .brand { display: flex; align-items: center; gap: 10px; padding: 5px 10px; font-weight: 650; text-decoration: none; } .brand img { border-radius: 7px; }
  .find { justify-content: flex-start; color: var(--muted); font-weight: 450; padding: 0 10px; } .find kbd { margin-left: auto; }
  nav { display: grid; gap: 2px; flex: 1; align-content: start; }
  nav a, .set { display: flex; align-items: center; gap: 12px; padding: 9px 10px; border-radius: var(--r); text-decoration: none; font-weight: 550; color: var(--muted); }
  nav a:hover, .set:hover { color: var(--ink); } nav a[aria-current], .set[aria-current] { color: var(--ink); background: linear-gradient(100deg, var(--pick), var(--soft)); box-shadow: var(--halo); } nav a[aria-current] :global(svg), .set[aria-current] :global(svg) { color: var(--right-ink); }
  .foot { display: grid; gap: 6px; } .by { padding: 6px 10px 0; } .by a { color: var(--ink); }
  :global(.group) { font-size: .875rem; font-weight: 550; color: var(--muted); padding: 20px 12px 6px; }
  @media (max-width: 1100px) { .app { --side: 76px; } .brand span, .by, .find span, .find kbd { display: none; } .find { justify-content: center; } .brand { padding: 5px 11px; } nav a, .set { flex-direction: column; gap: 2px; font-size: .75rem; padding: 8px 2px; } aside { padding-inline: 6px; } .foot :global(button) { width: 100%; padding: 0; } .foot :global(.t) { display: none; } }
  @media (max-height: 480px) { .brand, .find { display: none; } aside { padding-block: 6px; gap: 4px; overflow-y: auto; } nav a, .set { padding: 4px 2px; } .foot { gap: 2px; } }
  @media (max-width: 640px), (max-width: 860px) and (min-height: 481px) {
    .app { display: block; padding-bottom: calc(64px + env(safe-area-inset-bottom)); } .brand, .foot, .find { display: none; }
    aside { position: fixed; inset: auto 0 0; z-index: 20; height: auto; background: var(--surface); border: 0; border-top: 1px solid var(--line); padding: 5px 6px calc(5px + env(safe-area-inset-bottom)); }
    nav { display: flex; } nav a { flex: 1; } nav a[aria-current] { background: none; box-shadow: none; } :global(.toast) { bottom: calc(80px + env(safe-area-inset-bottom)) !important; }
  }
</style>