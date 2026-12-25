<script lang="ts">
  // One line in any list of the app.
  import type { Snippet } from 'svelte';
  interface Props { href: string; title: string; sub?: string; current?: boolean; lead?: Snippet; end?: Snippet }
  let { href, title, sub = '', current = false, lead, end }: Props = $props();
</script>
<a {href} aria-current={current || undefined}>
  {#if lead}<span class="lead num">{@render lead()}</span>{/if}
  <span class="tx"><b>{title}</b>{#if sub}<span class="small">{sub}</span>{/if}</span>
  {#if end}<span class="end small num">{@render end()}</span>{/if}
</a>
<style>
  @media (prefers-reduced-motion: no-preference) { a { transition: background-color .14s; } }
  a { display: flex; align-items: center; gap: 12px; padding: 9px 12px; min-height: 56px; border-radius: var(--r); text-decoration: none; }
  a:hover { background: var(--soft); } a[aria-current] { background: var(--pick); box-shadow: var(--lift), inset 0 0 0 1px var(--line); }
  .tx { flex: 1; min-width: 0; display: grid; line-height: 1.35; } b { font-weight: 550; } .tx > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tx span, .end, .lead { color: var(--muted); } a[aria-current] b { font-weight: 650; }
  .lead { width: 26px; height: 26px; display: grid; place-items: center; flex: none; font-size: .875rem; border-radius: 50%; } a[aria-current] .lead { background: var(--go); color: var(--on-go); } .end { display: flex; align-items: center; gap: 8px; flex: none; }
</style>