import process from 'node:process';
import { defineConfig, devices } from '@playwright/test';

const E2E_SERVER_PORT = 4174;
const E2E_SERVER_URL = `http://127.0.0.1:${E2E_SERVER_PORT}`;
const CI_RETRIES = 2;
const LOCAL_RETRIES = 0;
const SINGLE_WORKER = 1;
const SERVER_STARTUP_TIMEOUT_MS = 60_000;

export default defineConfig({
	testDir: './e2e',
	fullyParallel: false,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? CI_RETRIES : LOCAL_RETRIES,
	workers: SINGLE_WORKER,
	reporter: process.env.CI
		? [['github'], ['html', { open: 'never' }]]
		: [['list'], ['html', { open: 'never' }]],
	use: {
		baseURL: E2E_SERVER_URL,
		trace: 'on-first-retry',
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] },
		},
	],
	webServer: {
		command: `npm run dev -- --host 127.0.0.1 --port ${E2E_SERVER_PORT} --strictPort --bypass-lock`,
		url: E2E_SERVER_URL,
		reuseExistingServer: !process.env.CI,
		timeout: SERVER_STARTUP_TIMEOUT_MS,
	},
});
