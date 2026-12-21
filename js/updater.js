'use strict';
// ====================================================================
// self-update (Android app only): look at the latest GitHub release, offer to install it
// ====================================================================
const UPDATE_REPO = 'sandoramix/slop-piano-learner';
const UPDATE_APK = 'piano-practice.apk';
const inAndroidApp = () => !!(window.AndroidApp && window.AndroidApp.version);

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
  const ready = () => {                        // the APK is on the phone: only the install step is left
    msg.textContent = 'Version ' + tag.replace(/^v/, '') + ' is downloaded.';
    go.textContent = 'Install'; go.disabled = false; later.disabled = false;
  };
  if (window.AndroidApp.cached && window.AndroidApp.cached(url)) ready();
  go.onclick = () => {
    go.disabled = true; later.disabled = false;
    if (go.textContent !== 'Install') msg.textContent = 'Downloading…';
    window.__updateProgress = p => { if (p < 100) msg.textContent = 'Downloading… ' + p + '%'; else ready(); };
    window.__updateError = m => { msg.textContent = 'Update: ' + m; go.disabled = false; later.disabled = false; };
    window.AndroidApp.install(url);
  };
}

async function latestRelease() {
  const r = await fetch('https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('GitHub answered ' + r.status);
  const rel = await r.json();
  const asset = (rel.assets || []).find(a => a.name === UPDATE_APK);
  return { tag: rel.tag_name, url: asset && asset.browser_download_url };
}

// manual = true when the user pressed "Check for updates": report the result instead of staying quiet
async function checkForUpdate(manual) {
  if (!inAndroidApp()) return;
  const info = document.getElementById('updInfo'), btn = document.getElementById('updBtn');
  const say = t => { if (manual && info) info.textContent = t; };
  if (manual && btn) btn.disabled = true;
  say('Checking…');
  try {
    const { tag, url } = await latestRelease();
    const cur = window.AndroidApp.version();
    if (url && isNewer(tag, cur)) {
      say('Version ' + tag.replace(/^v/, '') + ' is available.');
      if (manual) { const d = document.getElementById('settingsDlg'); if (d && d.open) d.close(); }
      showUpdateBar(tag, url);
    } else say('You are up to date.');
  } catch (e) { say('Could not check: ' + e.message); }
  if (btn) btn.disabled = false;
}

function initAbout() {
  const now = document.getElementById('verNow'), btn = document.getElementById('updBtn'), info = document.getElementById('updInfo');
  if (!now) return;
  if (inAndroidApp()) {
    now.textContent = 'v' + window.AndroidApp.version();
    btn.onclick = () => checkForUpdate(true);
  } else {
    now.textContent = 'web version';
    btn.hidden = true;
    info.textContent = 'The web page is always the newest version. Updates only apply to the Android app.';
  }
}

window.addEventListener('load', () => { initAbout(); setTimeout(() => checkForUpdate(false), 3000); });

// "Download the app" link: only for Android visitors using a normal browser (not inside the app's own WebView)
(() => {
  const inApp = inAndroidApp() || /; wv\)/.test(navigator.userAgent);
  if (/Android/i.test(navigator.userAgent) && !inApp) document.getElementById('apkLink').hidden = false;
})();
