<script lang="ts">
  // Android app: get the songs of a website running this app, its private ones included, and keep them on the phone.
  import { connectSite, prefs, pulled, site } from '../lib/store.svelte';
  import { plural } from '../lib/util';
  let address = $state(site() ?? ''), error = $state(''), busy = $state(false);
  async function get() { busy = true; error = ''; try { await connectSite(address); address = prefs.site; } catch (e: any) { error = e.message; } busy = false; }
</script>
<section class="panel">
  <h3>From your website</h3>
  <p class="small muted">Downloads every song of the website this app belongs to, so they also play offline.</p>
  <form class="row" onsubmit={e => { e.preventDefault(); void get(); }}><input type="text" inputmode="url" autocapitalize="off" autocorrect="off" placeholder="https://piano.example.com" aria-label="Website address" bind:value={address}><button class="go" disabled={busy || !address.trim()}>{busy ? 'Getting songs…' : 'Get songs'}</button></form>
  <p class={['small', { err: error || pulled.error }]} role="status">{error || pulled.error || (pulled.total ? `${pulled.kept} of ${plural(pulled.total, 'extra song')} on this phone.` : site() && prefs.site ? 'The website has no songs beyond those in the app.' : '')}</p>
</section>
<style>input { flex: 1; min-width: 180px; }</style>