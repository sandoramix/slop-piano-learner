<script lang="ts">
  import { asset } from '$app/paths';
  import { href } from '../lib/nav';
  let { title }: { title?: string } = $props();
</script>
<a class="brand" {title} aria-label="Klaviatura" href={href('welcome')}><img src={asset('icon.svg')} alt="" width="34" height="34"><span>Klaviatura</span></a>

<style>
  .brand { display: flex; align-items: center; gap: 10px; padding: 3px 8px; font-size: 1.1875rem; font-weight: 750; letter-spacing: -.035em; text-decoration: none; }
  /* the tile is almost as dark as the page: a fine edge keeps its shape */
  img { border-radius: 8px; box-shadow: 0 0 0 1px var(--line); }
</style>