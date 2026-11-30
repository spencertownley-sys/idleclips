import { defineConfig, devices } from '@playwright/test';

const phone = { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } };

/**
 * Smoke tests run against the production build. The ending playthroughs need the debug panel
 * (jump to act, grant resources, x100), so they run against a separate debug build.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: 'list',
  use: { trace: 'off' },
  projects: [
    {
      name: 'desktop',
      testMatch: /smoke\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4173' },
    },
    {
      name: 'phone',
      testMatch: /smoke\.spec\.ts/,
      use: { ...phone, baseURL: 'http://localhost:4173' },
    },
    {
      name: 'endings-desktop',
      testMatch: /endings\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        baseURL: 'http://localhost:4174',
      },
    },
    {
      name: 'endings-phone',
      testMatch: /endings\.spec\.ts/,
      use: { ...phone, baseURL: 'http://localhost:4174' },
    },
  ],
  webServer: [
    {
      command: 'npm run build && npm run preview -- --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command:
        'VITE_DEBUG=1 npx vite build --outDir dist-debug && npx vite preview --outDir dist-debug --port 4174 --strictPort --bypass-lock',
      url: 'http://localhost:4174',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
