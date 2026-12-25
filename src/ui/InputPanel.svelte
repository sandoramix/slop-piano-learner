<script lang="ts">
  // Connect a piano: MIDI keyboard, microphone, or neither.
  import Mic from '@lucide/svelte/icons/mic';
  import Piano from '@lucide/svelte/icons/piano';
  import { gateOf, input } from '../lib/input.svelte';
  import { prefs } from '../lib/store.svelte';
  import { sayNote } from '../lib/names.svelte';
</script>

<section class="panel stack">
  <h3>MIDI keyboard</h3>
  <p class="small muted">The most accurate. Works with a digital piano over USB or Bluetooth.</p>
  {#if input.midi.length}
    <p class="row"><Piano size={20} color="var(--ok)" /> Connected: {input.midi.map(m => m.name).join(', ')}</p>
    {#if input.midi.length > 1}
      <label class="field">Listen to <select value={prefs.midiIn} onchange={e => input.selectMidi(e.currentTarget.value)}><option value="all">All keyboards</option>{#each input.midi as m (m.id)}<option value={m.id}>{m.name}</option>{/each}</select></label>
    {/if}
    <label class="field"><span>Play sound from the app<br><span class="small muted">For keyboards without speakers</span></span><input type="checkbox" bind:checked={prefs.midiSound}></label>
  {:else}
    <div><button class="go" onclick={() => input.connectMidi()}><Piano size={20} /> Connect keyboard</button></div>
  {/if}
  {#if input.midiError}<p class="small err" role="alert">{input.midiError}</p>{/if}
</section>

<section class="panel stack">
  <h3>Microphone</h3>
  <p class="small muted">For any piano. Put the device close to it. Sound never leaves this device.</p>
  <div class="row">
    <button class={{ go: input.mic !== 'on' }} disabled={input.mic === 'starting'} onclick={() => (input.mic === 'on' ? input.stopMic() : input.startMic())}><Mic size={20} /> {input.mic === 'on' ? 'Stop listening' : input.mic === 'starting' ? 'Waiting for permission…' : 'Start listening'}</button>
    {#if input.mic === 'on'}
      <span class="meter" title="The line is the level a note must pass"><i style:width="{input.level * 100}%"></i><b style:left="{Math.min(98, gateOf(prefs.sens) * 600)}%"></b></span>
    {/if}
  </div>
  {#if input.error}<p class="small err" role="alert">{input.error}</p>{/if}
  <label class="field">Input <select value={prefs.micId} onchange={e => input.selectMic(e.currentTarget.value)}>{#each input.mics as m (m.id)}<option value={m.id}>{m.name}</option>{/each}</select></label>
  <label class="field"><span>Sensitivity<br><span class="small muted">Raise it if notes are not heard</span></span><input type="range" min="1" max="100" bind:value={prefs.sens}></label>
  <label class="field"><span>Delay: <span class="num">{prefs.lat} ms</span><br><span class="small muted">Raise it if you always score late</span></span><input type="range" min="0" max="400" step="10" bind:value={prefs.lat}></label>
  <label class="field"><span>Accept any octave</span><input type="checkbox" bind:checked={prefs.anyOct}></label>
</section>

<p class="small muted">No piano nearby? Click the keys on screen, or use the computer keyboard: A S D F G H J K are white keys from C, W E T Y U the black ones. Comma and full stop change the octave.</p>
<p aria-live="off">Heard now: <b class="num">{input.heard.length ? input.heard.slice(0, 8).map(sayNote).join(' ') : 'nothing'}</b></p>

<style>
  .meter { position: relative; flex: 1; min-width: 120px; height: 12px; border-radius: 6px; background: var(--soft); overflow: hidden; }
  .meter i { position: absolute; inset: 0 auto 0 0; background: var(--ok); }
  .meter b { position: absolute; top: 0; bottom: 0; width: 3px; background: var(--ink); }
</style>
