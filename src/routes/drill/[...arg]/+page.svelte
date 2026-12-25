<script lang="ts">
  import { page } from '$app/state';
  import Drill from './Drill.svelte';
</script>
{#key page.params.arg}<Drill arg={page.params.arg ?? ''} />{/key}
