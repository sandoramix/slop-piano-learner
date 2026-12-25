<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { pathOf } from '#lib/slug.ts';
  import { href } from '#lib/nav.ts';
  import { findSong } from '#lib/store.svelte.ts';
  import Play from './Play.svelte';
  let id = $state('');
  $effect(() => {
    const arg = page.params.id!; let gone = false;
    void untrack(() => findSong(arg)).then(found => { if (gone) return; id = found; if (pathOf(found) !== arg) void goto(href('play', found), { replace: true, reset: false }); });
    return () => { gone = true; };
  });
</script>
{#key id}{#if id}<Play {id} />{/if}{/key}