import { mount } from 'svelte';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './app.css';
import App from './App.svelte';
import { inAndroidApp } from './lib/updater.svelte';

mount(App, { target: document.getElementById('app')! });

if (!inAndroidApp()) {
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = './manifest.webmanifest'; document.head.append(l);
  registerSW({ immediate: true });
}
// caches left behind by the first version of the app
if ('caches' in window) void caches.keys().then(ks => ks.filter(k => /^piano-practice-v\d+$/.test(k)).forEach(k => caches.delete(k)));
