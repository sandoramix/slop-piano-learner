// Run after `tauri android init`: drops the audio-capture Kotlin code into the generated
// Android project and adds the permissions / service it needs to AndroidManifest.xml.
import { readFileSync, writeFileSync, mkdirSync, existsSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const conf = JSON.parse(readFileSync(join(root, 'src-tauri', 'tauri.conf.json'), 'utf8'));
const pkg = conf.identifier.replace(/-/g, '_');
const main = join(root, 'src-tauri', 'gen', 'android', 'app', 'src', 'main');
if (!existsSync(main)) throw new Error('run `tauri android init` first (missing ' + main + ')');

const javaDir = join(main, 'java', ...pkg.split('.'));
mkdirSync(javaDir, { recursive: true });
const repo = process.env.GITHUB_REPOSITORY || 'sandoramix/slop-piano-learner';   // where the in-app updater looks for releases
for (const f of ['MainActivity.kt', 'AudioCaptureService.kt', 'MicCapture.kt', 'Updater.kt']) {
  const src = readFileSync(join(root, 'android-overlay', f), 'utf8').replaceAll('__PACKAGE__', pkg).replaceAll('__REPO__', repo);
  writeFileSync(join(javaDir, f), src);
  console.log('wrote', join(javaDir, f));
}

// `tauri icon` runs before the project exists, so `android init` leaves its stock launcher icon: put ours in.
const icons = join(root, 'src-tauri', 'icons', 'android');
if (!existsSync(icons)) throw new Error('run `tauri icon icon/icon.json` first (missing ' + icons + ')');
cpSync(icons, join(main, 'res'), { recursive: true });
console.log('copied launcher icons');

const manPath = join(main, 'AndroidManifest.xml');
let man = readFileSync(manPath, 'utf8');
const perms = ['RECORD_AUDIO', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_MEDIA_PROJECTION', 'POST_NOTIFICATIONS', 'REQUEST_INSTALL_PACKAGES'];
const missing = perms.filter(p => !man.includes(`android.permission.${p}"`));
if (missing.length) {
  const tags = missing.map(p => `    <uses-permission android:name="android.permission.${p}" />\n`).join('');
  man = man.replace('<application', tags + '    <application');
}
if (!man.includes('AudioCaptureService')) {
  man = man.replace('</application>',
    '    <service android:name=".AudioCaptureService" android:exported="false" android:foregroundServiceType="mediaProjection" />\n    </application>');
}
if (!man.includes('UpdateFileProvider')) {            // hands the downloaded APK to the system installer
  man = man.replace('</application>',
    '    <provider android:name=".UpdateFileProvider" android:authorities="${applicationId}.updates" android:exported="false" android:grantUriPermissions="true">\n' +
    '            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/update_paths" />\n' +
    '        </provider>\n    </application>');
}
const xmlDir = join(main, 'res', 'xml');
mkdirSync(xmlDir, { recursive: true });
writeFileSync(join(xmlDir, 'update_paths.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<paths>\n    <cache-path name="updates" path="updates/" />\n</paths>\n');
writeFileSync(manPath, man);
console.log('patched', manPath);
