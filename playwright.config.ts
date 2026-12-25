/// <reference types="node" />
import { defineConfig } from '@playwright/test';
import { publicPort } from './tests/ports.mjs';

const site = `http://localhost:${publicPort}`;

/** Runs against the built site, in the Chrome that is already installed. Build first. */
export default defineConfig({
  testDir: 'tests',
  // The unit tests have a runner of their own
  testMatch: '*.spec.ts',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: 0,
  // Nothing is kept, so no picture of a page ever leaves the machine it was made on
  reporter: 'list',
  use: { baseURL: site, channel: 'chrome', viewport: { width: 1000, height: 700 }, trace: 'off', screenshot: 'off', video: 'off' },
  webServer: { command: 'node tests/serve.mjs', url: site, reuseExistingServer: false, timeout: 120_000 },
});
