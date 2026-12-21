// Usage: node scripts/set-version.mjs 1.2.3
// Writes the version into tauri.conf.json (the Android versionName/versionCode come from it) and package.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || '')) {
  console.error(`version must look like 1.2.3 (got "${v}"); tag the release as v1.2.3`);
  process.exit(1);
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
for (const f of [join('src-tauri', 'tauri.conf.json'), 'package.json']) {
  const p = join(root, f);
  const j = JSON.parse(readFileSync(p, 'utf8'));
  j.version = v;
  writeFileSync(p, JSON.stringify(j, null, 2) + '\n');
  console.log(f, '->', v);
}
