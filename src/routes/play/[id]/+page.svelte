<script lang="ts">
  import { page } from '$app/state';
  import Play from './Play.svelte';
</script>
{#key page.params.id}<Play id={page.params.id!} />{/key}
