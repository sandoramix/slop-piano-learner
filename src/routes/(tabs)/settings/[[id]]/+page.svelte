<script lang="ts">
  import { INSTRUMENTS, tone, warmUp } from '#lib/audio.ts';
  import { nativeRotation } from '#lib/device.svelte.ts';
  import { handSettings } from '#lib/score.ts';
  import { dayKey, exportBackup, importBackup, prefs } from '#lib/store.svelte.ts';
  import { APK_URL, AUTHOR_URL, appVersion, checkForUpdate, inAndroidApp, offerApk, REPO_URL } from '#lib/updater.svelte.ts';
  import InputPanel from '#ui/InputPanel.svelte';
  import { say, sayNote, type NameStyle } from '#lib/names.svelte.ts';
  import { page } from '$app/state';
  import { href } from '#lib/nav.ts';
  import Detail from '#ui/Detail.svelte';
  import HandStyle from '#ui/HandStyle.svelte';
  import Reset from '#ui/Reset.svelte';
  import Row from '#ui/Row.svelte';
  import Seg from '#ui/Seg.svelte';
  import Split from '#ui/Split.svelte';
  const arg = $derived(page.params.id ?? '');
  const PARTS = [['piano', 'Your piano', 'Keyboard or microphone'], ['sound', 'Sound', 'Instrument and volume'], ['display', 'Display', 'Theme, note names, hands'], ['practice', 'Practice', 'Daily goal, files'], ['backup', 'Saves', 'Backup, restore, reset'], ['about', 'About', 'Who built this, version, source']];
  const part = $derived(PARTS.find(p => p[0] === arg)?.[0] ?? 'piano');
  let file: HTMLInputElement, note = $state(''), bad = $state(false), checked = $state('');
  function save() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportBackup()], { type: 'application/json' })); a.download = `piano-practice-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function restore(f?: File) { if (!f) return; try { importBackup(await f.text()); bad = false; note = 'Backup restored.'; } catch (e: any) { bad = true; note = e.message; } }
</script>
<Split title="Settings" page="settings" open={!!arg}>
  {#snippet list()}{#each PARTS as [id, title, sub] (id)}<Row href={href('settings', id)} {title} {sub} current={id === part} />{/each}{/snippet}
  {#if part === 'piano'}<Detail title="Your piano"><InputPanel /></Detail>
  {:else if part === 'sound'}<Detail title="Sound"><section class="opts">
    <label class="field">Instrument <select value={prefs.inst} onchange={e => { prefs.inst = e.currentTarget.value; warmUp(); }}>{#each INSTRUMENTS as i (i.id)}<option value={i.id}>{i.name}</option>{/each}</select></label>
    <label class="field">Volume <input type="range" min="0" max="127" bind:value={prefs.volume}></label>
    <div><button onclick={() => [60, 64, 67].forEach((m, i) => tone(m, 1, 80, i * 0.15))}>Test sound</button></div>
    <p class="small muted">Samples download from the internet the first time, then stay on this device.</p>
  </section></Detail>
  {:else if part === 'display'}<Detail title="Display"><section class="opts">
    <div class="field"><span>Theme</span><Seg label="Theme" value={prefs.theme} options={[['dark', 'Dark'], ['light', 'Light'], ['auto', 'As device']] as const} onpick={v => (prefs.theme = v)} /></div>
    <div class="field"><span>Note names<br><span class="small muted">The number is the octave: {sayNote(60)} is the middle one</span></span><Seg label="Note names" value={prefs.names} options={[['doremi', 'Do Re Mi'], ['cyr', 'До Ре Мі'], ['letters', 'C D E']] as const} onpick={(v: NameStyle) => (prefs.names = v)} /></div>
    <label class="field">Names on keys <select bind:value={prefs.labels}><option value="all">All white keys</option><option value="c">Only {say('C')}</option><option value="none">None</option></select></label>
    <div class="field"><span>Hands on the keyboard</span><HandStyle off /></div>
    <label class="field">Clefs on the sheet <select bind:value={prefs.clef}><option value="auto">Automatic</option><option value="R">Treble only</option><option value="L">Bass only</option></select></label>
    <label class="field">Less motion <input type="checkbox" bind:checked={prefs.calm}></label>
    {#if nativeRotation()}<label class="field">Always landscape <input type="checkbox" checked={prefs.orient === 'landscape'} onchange={e => (prefs.orient = e.currentTarget.checked ? 'landscape' : 'auto')}></label>{/if}
  </section></Detail>
  {:else if part === 'practice'}<Detail title="Practice"><section class="opts">
    <label class="field">Daily goal <select bind:value={prefs.goal}>{#each [5, 10, 15, 20, 30, 45, 60] as g (g)}<option value={g}>{g} minutes</option>{/each}</select></label>
    <label class="field"><span>First track is the right hand<br><span class="small muted">For MIDI files that do not say. Applies when a song opens</span></span><input type="checkbox" bind:checked={prefs.staff} onchange={() => (handSettings.staffOrder = prefs.staff)}></label>
  </section></Detail>
  {:else if part === 'backup'}<Detail title="Saves"><section class="opts">
    <p class="small muted">Songs and progress live only in this browser. Clearing its data deletes them.</p>
    <div class="row"><button onclick={save}>Save backup</button><button onclick={() => file.click()}>Restore backup</button></div>
    <p class={['small', { err: bad }]} role="status">{note}</p>
    <Reset onsave={save} />
  </section></Detail>
  {:else if part === 'about'}<Detail title="About"><section class="opts">
    <p>Piano Practice was designed and built by <a href={AUTHOR_URL} target="_blank" rel="noopener author">sandoramix</a>, to get better at the piano and to share it with anyone who wants the same.</p>
    <p><a href={href('welcome')}>What the app does</a></p>
    <p>Version {appVersion()}. Free, no account, no ads, no tracking. <a href={REPO_URL} target="_blank" rel="noopener">Source code</a></p>
    {#if inAndroidApp()}<div class="row"><button onclick={async () => { checked = 'Checking…'; checked = await checkForUpdate(); }}>Check for updates</button><span role="status">{checked}</span></div>{/if}
    {#if offerApk()}<p><a href={APK_URL}>Download the Android app</a></p>{/if}
  </section></Detail>
  {/if}
</Split>
<input type="file" accept=".json,application/json" hidden bind:this={file} onchange={e => { restore(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }}>
<style>.opts { display: grid; gap: 14px; max-width: 660px; }</style>
