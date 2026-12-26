import { defineConfig } from '@playwright/test';

const ipadMini6 = { deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: 'list',
  use: { baseURL: 'http://localhost:4310/Darts-Scoring/', locale: 'fr-CH', trace: 'off' },
  projects: [
    { name: 'paysage', use: { ...ipadMini6, viewport: { width: 1133, height: 744 } } },
    { name: 'portrait', use: { ...ipadMini6, viewport: { width: 744, height: 1133 } } },
  ],
  webServer: {
    command: 'node e2e/static-server.mjs',
    url: 'http://localhost:4310/Darts-Scoring/',
    reuseExistingServer: !process.env['CI'],
  },
});
