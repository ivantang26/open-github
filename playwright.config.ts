import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e', fullyParallel: false, workers: 1,
  timeout: 60000, expect: { timeout: 15000 },
  use: { baseURL: 'http://127.0.0.1:4311', viewport: { width: 1440, height: 1000 }, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'npx tsx apps/api/server.ts', url: 'http://127.0.0.1:4311/api/v1/health', reuseExistingServer: false,
    env: { PORT: '4311', CHANGEMESH_DATA_DIR: `.test-data/e2e-${Date.now()}`, CHANGEMESH_TEST_FAST: '1' }, timeout: 60000 },
});
