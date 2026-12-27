import { defineConfig } from '@playwright/test';
// Always muted and headless. Runs against the production build.
export default defineConfig({
  testDir: 'tests', timeout: 180000, workers: 2, fullyParallel: true, reporter: [['list']], retries: 0,
  use: { baseURL: 'http://localhost:5311', viewport: { width: 1440, height: 900 }, channel: 'chrome', launchOptions: { args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } },
  webServer: { command: 'npm run preview -- --port 5311 --strictPort', port: 5311, reuseExistingServer: true },
});
