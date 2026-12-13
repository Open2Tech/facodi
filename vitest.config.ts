import { defineConfig, configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import path from 'path';

export default defineConfig({
  plugins: [
    stylex.vite({
      aliases: {
        '@/*': [path.resolve(import.meta.dirname, 'src/*')],
      },
      unstable_moduleResolution: {
        rootDir: import.meta.dirname,
        type: 'commonJS',
      },
      useCSSLayers: {
        before: ['reset', 'base', 'components'],
        after: ['utilities'],
        prefix: 'facodi',
      },
    }),
    react(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/shared/test/setup.ts'],
    // Node 25+ ships an empty global localStorage that shadows the jsdom one.
    execArgv: ['--no-experimental-webstorage'],
    // Tests never reach a real Supabase project; keep them independent of .env and CI secrets.
    env: {
      VITE_SUPABASE_URL: 'https://test-project.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    },
    exclude: [...configDefaults.exclude, 'e2e/**', 'supabase/functions/**/*.test.ts', 'scripts/enrichment/youtube-data-api-utils.test.mjs'],
  },
});
