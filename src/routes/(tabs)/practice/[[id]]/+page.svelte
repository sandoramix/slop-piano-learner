<script lang="ts">
  import { DRILLS, drillById } from '#lib/catalog.ts';
  import { page } from '$app/state';
  import { href } from '#lib/nav.ts';
  import Drill from '#ui/detail/Drill.svelte';
  import Row from '#ui/Row.svelte';
  import Split from '#ui/Split.svelte';
  const arg = $derived(page.params.id ?? '');
  const id = $derived(drillById(arg) ? arg : DRILLS[0].id);
</script>
<Split title="Exercises" sub="Two or three minutes each is enough" page="practice" open={!!arg}>
  {#snippet list()}{#each new Set(DRILLS.map(d => d.group)) as g (g)}
    <h2 class="group">{g}</h2>
    {#each DRILLS.filter(d => d.group === g) as d (d.id)}<Row href={href('practice', d.id)} title={d.title} sub={d.about} current={d.id === id} />{/each}
  {/each}{/snippet}
  {#key id}<Drill {id} />{/key}
</Split>