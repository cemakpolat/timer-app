import { defineConfig, devices } from '@playwright/test';

// The e2e suite runs against the Firebase emulators (see `npm run test:e2e`).
// `firebase emulators:exec` exports FIREBASE_*_EMULATOR_HOST for the command it runs.
const PORT = Number(process.env.E2E_PORT || 4317);
const PROJECT_ID = 'demo-timerapp';
const databaseEmulator = process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9401';
const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9499';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Production build by default (what gets deployed); E2E_DEV_SERVER=1 uses the dev server instead
    command: process.env.E2E_DEV_SERVER
      ? `npx vite --port ${PORT} --strictPort`
      : `npx vite build --outDir build-e2e --emptyOutDir && npx vite preview --outDir build-e2e --port ${PORT} --strictPort`,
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
      // Never talk to App Check / reCAPTCHA in tests, even if a local .env sets a key
      REACT_APP_RECAPTCHA_SITE_KEY: '',
      REACT_APP_APPCHECK_DEBUG_TOKEN: '',
    },
  },
});
