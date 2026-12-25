import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
export default {
  preprocess: vitePreprocess(),
  // `input` is both an HTML element and the name of our note-input object; the compiler picks the element, as intended
  compilerOptions: { warningFilter: w => w.code !== 'component_name_lowercase' },
};
