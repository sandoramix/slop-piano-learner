<script lang="ts">
  // One line in any list of the app.
  import type { Snippet } from 'svelte';
  interface Props { href: string; title: string; sub?: string; current?: boolean; done?: boolean; before?: Snippet; lead?: Snippet; end?: Snippet }
  let { href, title, sub = '', current = false, done = false, before, lead, end }: Props = $props();
</script>
<div class={{ current }}>{@render before?.()}<a {href} aria-current={current || undefined}>
  {#if lead}<span class={["lead num", { done }]}>{@render lead()}</span>{/if}
  <span class="tx"><b>{title}</b>{#if sub}<span class="small">{sub}</span>{/if}</span>
  {#if end}<span class="end small num">{@render end()}</span>{/if}
</a></div>
<style>
  @media (prefers-reduced-motion: no-preference) { div { transition: background-color .14s; } }
  div { display: flex; align-items: center; border-radius: var(--r); } div > :global(button) { margin-left: 10px; }
  a { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 9px 12px; min-height: 56px; border-radius: var(--r); text-decoration: none; }
  div:hover { background: var(--soft); } div.current { background: linear-gradient(100deg, var(--pick), var(--pick-2)); box-shadow: var(--lift), var(--halo), inset 0 0 0 1px var(--line); }
  .tx { flex: 1; min-width: 0; display: grid; line-height: 1.35; } b { font-weight: 550; } .tx > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx span, .end, .lead { color: var(--muted); } a[aria-current] b { font-weight: 650; }
  .lead { width: 28px; height: 28px; display: grid; place-items: center; flex: none; font-size: .8125rem; font-weight: 600; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--line); } .done { background: var(--ok-soft); color: var(--ok); box-shadow: none; } a[aria-current] .lead { background: var(--go); color: var(--on-go); box-shadow: none; } .end { display: flex; align-items: center; gap: 8px; flex: none; }
</style>