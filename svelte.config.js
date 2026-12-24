import preprocess from 'svelte-preprocess';
import adapter from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://kit.svelte.dev/docs/integrations#preprocessors
	// for more information about preprocessors
	preprocess: [
		vitePreprocess(),
		preprocess({
			postcss: true
		})
	],

	kit: {
		// adapter-vercel 5.1 only auto-detects Node 18/20; Vercel now builds on newer Node
		adapter: adapter({ runtime: 'nodejs24.x' }),
		alias: {
			'@/lib': 'src/lib/*',
			'@/utils': 'src/utils/*',
			'@/types': 'src/types/*',
			'@/static': 'src/static/*',
			'@/routes': 'src/routes/*',
			'@/assets': 'src/assets/*',
			'@/stores': 'src/stores/*',
			'@/services': 'src/services/*',
			'@/components': 'src/components/*'
		}
	}
};

export default config;
