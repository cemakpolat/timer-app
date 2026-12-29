import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';

// The source keeps JSX in .js files (a Create React App convention). Vite only
// parses JSX in .jsx/.tsx, so compile JSX in src/**/*.js up front instead of
// renaming every file.
const SRC_JS_RE = /\/src\/.*\.js$/;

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
  plugins: [jsxInJs(), react()],
  // REACT_APP_* names are kept so existing .env files and CI secrets keep working.
  envPrefix: ['VITE_', 'REACT_APP_'],
  optimizeDeps: {
    // Lets the dev server's dependency scan parse the JSX in src/**/*.js
    rolldownOptions: { moduleTypes: { '.js': 'jsx' } },
  },
  server: {
    port: 3000,
  },
  preview: {
    port: 3000,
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
