'use strict';
// ====================================================================
// self-update (Android app only): look at the latest GitHub release, offer to install it
// ====================================================================
const UPDATE_REPO = 'sandoramix/slop-piano-learner';
const UPDATE_APK = 'piano-practice.apk';

function semverParts(v) { return String(v).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0); }
function isNewer(a, b) {                                   // is version a newer than b?
  const x = semverParts(a), y = semverParts(b);
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}

function showUpdateBar(tag, url) {
  let bar = document.getElementById('updateBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'updateBar'; document.body.appendChild(bar); }
  const msg = document.createElement('span');
  msg.textContent = 'Version ' + tag.replace(/^v/, '') + ' is available.';
  const go = document.createElement('button'); go.className = 'primary'; go.textContent = 'Update';
  const later = document.createElement('button'); later.textContent = 'Later';
  bar.replaceChildren(msg, go, later);
  later.onclick = () => bar.remove();
  go.onclick = () => {
    go.disabled = true; later.disabled = true; msg.textContent = 'Downloading…';
    window.__updateProgress = p => { msg.textContent = p < 100 ? 'Downloading… ' + p + '%' : 'Downloaded. Confirm the install on the next screen.'; if (p >= 100) later.disabled = false; };
    window.__updateError = m => { msg.textContent = 'Update failed: ' + m; go.disabled = false; later.disabled = false; };
    window.AndroidApp.install(url);
  };
}

async function checkForUpdate() {
  if (!window.AndroidApp || !window.AndroidApp.version) return;
  try {
    const r = await fetch('https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;                                     // private repo, offline, rate limited: stay quiet
    const rel = await r.json();
    const asset = (rel.assets || []).find(a => a.name === UPDATE_APK);
    if (asset && isNewer(rel.tag_name, window.AndroidApp.version())) showUpdateBar(rel.tag_name, asset.browser_download_url);
  } catch (e) {}
}
window.addEventListener('load', () => setTimeout(checkForUpdate, 3000));

// "Download the app" link: only for Android visitors using a normal browser (not inside the app's own WebView)
(() => {
  const inApp = !!window.AndroidApp || /; wv\)/.test(navigator.userAgent);
  if (/Android/i.test(navigator.userAgent) && !inApp) document.getElementById('apkLink').hidden = false;
})();
