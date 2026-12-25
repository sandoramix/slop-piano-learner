import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
// `vite build --mode app` makes the copy bundled into the Android app: no service worker, files are already local
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { outDir: mode === 'app' ? 'app-dist' : 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1300 },
  test: { include: ['tests/*.test.ts'] },
  plugins: [
    svelte(),
    VitePWA({
      disable: mode === 'app',
      registerType: 'autoUpdate',
      manifest: false,                       // public/manifest.webmanifest is linked by main.ts
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,json,mid,glb,webmanifest}'],
        maximumFileSizeToCacheInBytes: 4e6,
        // songs mounted next to the site: always the newest list, kept for offline use
        globIgnores: ['**/songs-extra/**'],
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.includes('/songs-extra/'), handler: 'NetworkFirst', options: { cacheName: 'songs-extra' } }],
      },
    }),
  ],
}));
