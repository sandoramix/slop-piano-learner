import { defineEnvVars } from '@sveltejs/kit/env';
export const variables = defineEnvVars({
  SONGS_DIR: { schema: v => v || 'songs-extra', description: 'Folder on the server with songs of your own and their index.json' },
  SITE_URL: { public: true, static: true, schema: v => (v || '').replace(/\/+$/, ''), description: 'Android build only: the website the app gets its songs from' },
});