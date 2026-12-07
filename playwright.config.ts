import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

/** E2E against the production build served by `vite preview` under the GitHub Pages base. */
const PORT = 4173;
const FIXTURE = resolve('e2e/fixtures/a2.wav');
const fakeMic = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${FIXTURE}`, '--autoplay-policy=no-user-gesture-required'];

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/oscillo-studio/`,
    serviceWorkers: 'block',
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, permissions: ['microphone'], launchOptions: { args: fakeMic } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: false, permissions: ['microphone'], launchOptions: { args: fakeMic } } }
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/oscillo-studio/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});
