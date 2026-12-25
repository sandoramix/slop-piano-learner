// The device around the page: theme, fullscreen, rotation, keeping the screen on.
import { refreshTheme } from './draw/theme';
import type { AndroidAudio } from './input.svelte';
import { prefs } from './store.svelte';

const root = document.documentElement;
const native = () => (window as any).AndroidAudio as AndroidAudio | undefined;
export const nativeRotation = () => !!native()?.setLandscape;
export const device = $state({ fullscreen: false, canFullscreen: !!root.requestFullscreen });

export function initDevice() {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const theme = () => {
    root.dataset.theme = prefs.theme === 'auto' ? (dark.matches ? 'dark' : 'light') : prefs.theme;
    refreshTheme();
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
  };
  dark.addEventListener('change', theme);
  $effect.root(() => {
    $effect(theme);
    $effect(() => { root.classList.toggle('calm', prefs.calm); });
    $effect(() => { native()?.setLandscape?.(prefs.orient === 'landscape'); });
  });
  document.addEventListener('fullscreenchange', () => {
    device.fullscreen = !!document.fullscreenElement;
    if (!device.fullscreen) try { screen.orientation.unlock(); } catch { /* not supported */ }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wanted) void lock(); });
}
export async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    await root.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as any).lock?.('landscape');
  } catch { /* desktop browsers refuse the rotation lock, which is fine */ }
}
let sentinel: WakeLockSentinel | null = null, wanted = false;
async function lock() {
  if (sentinel || !('wakeLock' in navigator)) return;
  try { sentinel = await navigator.wakeLock.request('screen'); sentinel.addEventListener('release', () => { sentinel = null; }); } catch { sentinel = null; }
}
export function keepAwake(on: boolean) { wanted = on; if (on) void lock(); else { void sentinel?.release(); sentinel = null; } }
