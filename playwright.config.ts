import type { PlaywrightTestConfig } from '@playwright/test';

const config: PlaywrightTestConfig = {
	webServer: {
		command: 'npm run build && npm run preview',
		port: 4173
	},
	testDir: 'tests',
	// Playwright's default pattern needs a `.test.ts` suffix, so `tests/test.ts` was never run
	testMatch: /(.+\.)?(test|spec)\.[jt]s/,
	use: {
		// headless browsers often have no graphics card: draw the 3D motorbike in software
		launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }
	}
};

export default config;
