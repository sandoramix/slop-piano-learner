// Android app only: look at the latest GitHub release and offer to install it.
const REPO = 'sandoramix/slop-piano-learner', APK = 'piano-practice.apk';
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/${APK}`;
export const AUTHOR_URL = 'https://github.com/sandoramix';
export const REPO_URL = `https://github.com/${REPO}`;
interface AndroidApp { version(): string; install(url: string): void; cached?(url: string): boolean }
const app = () => (window as any).AndroidApp as AndroidApp | undefined;
export const inAndroidApp = () => !!app()?.version;
export const appVersion = () => app()?.version() ?? __APP_VERSION__;
/** Worth offering the app: an Android phone in a normal browser. */
export const offerApk = () => /Android/i.test(navigator.userAgent) && !inAndroidApp() && !/; wv\)/.test(navigator.userAgent);

export const update = $state({ tag: '', url: '', message: '', ready: false, busy: false, hidden: false });

export function isNewer(a: string, b: string): boolean {
  const p = (v: string) => v.replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0), x = p(a), y = p(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
/** Returns what to tell the user when they asked for the check themselves. */
export async function checkForUpdate(): Promise<string> {
  if (!inAndroidApp()) return '';
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('GitHub answered ' + r.status);
    const rel = await r.json(), url = (rel.assets || []).find((a: { name: string }) => a.name === APK)?.browser_download_url;
    if (!url || !isNewer(rel.tag_name, appVersion())) return 'You have the newest version.';
    const v = String(rel.tag_name).replace(/^v/, '');
    Object.assign(update, { tag: v, url, hidden: false, ready: !!app()!.cached?.(url), message: '' });
    return `Version ${v} is available.`;
  } catch (e: any) { return 'Could not check for updates: ' + e.message; }
}
export function installUpdate() {
  update.busy = true; if (!update.ready) update.message = 'Downloading…';
  const w = window as any;
  w.__updateProgress = (p: number) => { if (p < 100) update.message = `Downloading… ${p}%`; else Object.assign(update, { ready: true, busy: false, message: '' }); };
  w.__updateError = (m: string) => { Object.assign(update, { busy: false, message: 'Update failed: ' + m }); };
  app()!.install(update.url);
}
