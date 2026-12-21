// Copies the static site into app-dist/, which Tauri bundles as the app's frontend.
// sw.js is left out: the service worker is pointless inside the app (assets are bundled).
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'app-dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'manifest.webmanifest', 'icon.svg', 'css', 'js', 'songs']) {
  cpSync(join(root, f), join(out, f), { recursive: true });
}
console.log('staged web files in', out);
