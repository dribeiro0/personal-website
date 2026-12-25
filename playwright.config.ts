/// <reference types="node" />
import { defineConfig } from '@playwright/test';

/** Runs against the built site, in the Chrome that is already installed. Build first. */
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: 0,
  // Nothing is kept, so no picture of a page ever leaves the machine it was made on
  reporter: 'list',
  use: { baseURL: 'http://localhost:4330', channel: 'chrome', viewport: { width: 1000, height: 700 }, trace: 'off', screenshot: 'off', video: 'off' },
  webServer: { command: 'node tests/serve.mjs', url: 'http://localhost:4330', reuseExistingServer: false, timeout: 120_000 },
});
