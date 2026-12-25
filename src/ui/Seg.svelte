<script lang="ts" generics="V extends string | number">
  let { value, options, onpick, label }: { value: V; options: readonly (readonly [V, string])[]; onpick: (v: V) => void; label: string } = $props();
</script>
<div class="seg" role="group" aria-label={label}>
  {#each options as [v, text] (v)}<button aria-pressed={v === value} onclick={() => onpick(v)}>{text}</button>{/each}
</div>
<style>.seg { overflow-x: auto; scrollbar-width: none; }</style>
