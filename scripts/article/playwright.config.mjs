import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

// Screenshot run for the Medium article (see screenshots.spec.mjs for how to run it).
// Same emulator-backed production build as the e2e suite, on its own port.
const PORT = Number(process.env.ARTICLE_PORT || 4327);
const PROJECT_ID = 'demo-timerapp';
const databaseEmulator = process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9401';
const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9499';

export default defineConfig({
  testDir: '.',
  testMatch: 'screenshots.spec.mjs',
  outputDir: '../../test-results/article',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx vite build --outDir build-e2e --emptyOutDir && npx vite preview --outDir build-e2e --port ${PORT} --strictPort`,
    cwd: ROOT,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      REACT_APP_USE_FIREBASE_EMULATOR: 'true',
      REACT_APP_FIREBASE_DATABASE_EMULATOR_HOST: databaseEmulator,
      REACT_APP_FIREBASE_AUTH_EMULATOR_HOST: authEmulator,
      REACT_APP_FIREBASE_API_KEY: 'demo-api-key',
      REACT_APP_FIREBASE_AUTH_DOMAIN: `${PROJECT_ID}.firebaseapp.com`,
      REACT_APP_FIREBASE_DATABASE_URL: `https://${PROJECT_ID}-default-rtdb.firebaseio.com`,
      REACT_APP_FIREBASE_PROJECT_ID: PROJECT_ID,
      REACT_APP_FIREBASE_STORAGE_BUCKET: `${PROJECT_ID}.appspot.com`,
      REACT_APP_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
      REACT_APP_FIREBASE_APP_ID: '1:000000000000:web:e2e',
      REACT_APP_RECAPTCHA_SITE_KEY: '',
      REACT_APP_APPCHECK_DEBUG_TOKEN: '',
    },
  },
});
