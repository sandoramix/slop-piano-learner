<script lang="ts">
  import { prefs } from '../lib/store.svelte';
  import Seg from './Seg.svelte';
  let { off = false }: { off?: boolean } = $props();
  const options = $derived([['2d', '2D'], ['3d', '3D'], ...(off ? [['off', 'Off']] : [])] as ['2d' | '3d' | 'off', string][]);
</script>
<Seg label="Hands on the keyboard" value={prefs.hands ? prefs.handStyle : 'off'} {options} onpick={v => { prefs.hands = v !== 'off'; if (v !== 'off') prefs.handStyle = v; }} />