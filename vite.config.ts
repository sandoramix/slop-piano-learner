import { readFileSync } from 'node:fs';
import node from '@sveltejs/adapter-node';
import files from '@sveltejs/adapter-static';
import { withPwa } from '@vite-pwa/sveltekit';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
// `vite build` makes the Node server in build/; `vite build --mode app` the files inside the Android app
export default defineConfig(({ mode }) => {
  const app = mode === 'app';
  return {
    define: { __APP_VERSION__: JSON.stringify(version), __REPO__: JSON.stringify(process.env.GITHUB_REPOSITORY || 'sandoramix/slop-klaviatura') },
    build: { chunkSizeWarningLimit: 1300 },
    test: { include: ['tests/*.test.ts'] },
    plugins: [
      withPwa({
        adapter: app ? files({ pages: 'app-dist', fallback: '200.html' }) : node(),
        paths: { relative: false },
        // `input` is both an HTML element and the name of our note-input object; the compiler picks the element, as intended
        compilerOptions: { warningFilter: (w: { code: string }) => w.code !== 'component_name_lowercase' },
      }, {
        disable: app,                          // the app has its files already
        registerType: 'autoUpdate',
        filename: 'sw.js',
        manifest: false,                       // static/manifest.webmanifest, linked in app.html
        maximumFileSizeToCacheInBytes: 4e6,
        generateSW: {
          globPatterns: ['client/**/*.{js,css,html,svg,woff2,json,glb,webmanifest}', 'client/songs/*.mid', 'prerendered/**/*.html'],
          navigateFallback: '/', navigateFallbackDenylist: [/\/api\//, /\.(txt|xml|png)$/],
        },
      }),
    ],
  };
});