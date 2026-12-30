import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// The source keeps JSX in .js files (a Create React App convention). Vite only
// parses JSX in .jsx/.tsx, so compile JSX in src/**/*.js up front instead of
// renaming every file.
const SRC_JS_RE = /\/src\/.*\.js$/;

// Cross-origin isolation enables SharedArrayBuffer, which the on-device Whisper
// (whisper.cpp WASM) voice input needs. Mirrored in firebase.json hosting headers.
const ISOLATION_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
};

const jsxInJs = () => {
  let jsx;
  return {
    name: 'jsx-in-js',
    enforce: 'pre',
    configResolved(config) {
      // Reuse the JSX options set by @vitejs/plugin-react (automatic runtime, fast refresh in dev)
      jsx = config.oxc ? config.oxc.jsx : undefined;
    },
    async transform(code, id) {
      const [file] = id.split('?');
      if (!SRC_JS_RE.test(file) || file.includes('/node_modules/')) return null;
      const result = await transformWithOxc(code, file, { lang: 'jsx', jsx });
      return { code: result.code, map: result.map };
    },
  };
};

export default defineConfig({
  plugins: [
    jsxInJs(),
    react(),
    VitePWA({
      manifest: false,
      injectRegister: false,
      // Updates wait for open app windows to close, never interrupting a timer.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'icon.svg', 'apple-touch-icon.png', 'logo192.png', 'logo512.png', 'maskable-512.png', 'manifest.json'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff,woff2}'],
        // The ~1.5 MB Whisper WASM bundle is loaded on demand, not precached.
        globIgnores: ['**/shout*.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/__/],
        cleanupOutdatedCaches: true,
        // Only the app shell is cached, not Firebase responses or large media.
        runtimeCaching: [],
      },
    }),
  ],
  // REACT_APP_* names are kept so existing .env files and CI secrets keep working.
  envPrefix: ['VITE_', 'REACT_APP_'],
  optimizeDeps: {
    // Lets the dev server's dependency scan parse the JSX in src/**/*.js
    rolldownOptions: { moduleTypes: { '.js': 'jsx' } },
    // The Whisper module spawns a worker from its own URL; pre-bundling would break that.
    exclude: ['@transcribe/shout', '@transcribe/transcriber'],
  },
  worker: {
    format: 'es',
  },
  server: {
    port: 3000,
    headers: ISOLATION_HEADERS,
  },
  preview: {
    port: 3000,
    headers: ISOLATION_HEADERS,
  },
  build: {
    // firebase.json hosting serves build/
    outDir: 'build',
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    include: ['src/**/*.{test,spec}.{js,jsx}'],
    // Same as CRA's Jest preset: reset mock state before every test.
    mockReset: true,
  },
});
