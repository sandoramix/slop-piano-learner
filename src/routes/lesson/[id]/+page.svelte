<script lang="ts">
  import { page } from '$app/state';
  import Lesson from './Lesson.svelte';
</script>
{#key page.params.id}<Lesson id={page.params.id!} />{/key}
