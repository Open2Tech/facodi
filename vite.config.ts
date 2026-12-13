import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import path from 'node:path';
import { visualizer } from 'rollup-plugin-visualizer';
import { VitePWA } from 'vite-plugin-pwa';
import { z } from 'zod';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_');
  z.object({
    VITE_SUPABASE_URL: z.url(),
    VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  }).parse(env);
  return {
    envPrefix: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'],
    server: { host: '::', port: 8080 },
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
      // Detailed Brotli analysis is a developer diagnostic, not a deployment artifact.
      ...(process.env.FACODI_BUILD_ANALYZE === '1' ? [visualizer({ open: false, brotliSize: true, filename: 'dist/stats.html' })] : []),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: false,
        workbox: {
          // Do not serve an obsolete cached SPA for online deep links.
          navigateFallback: null,
          directoryIndex: null,
          cleanupOutdatedCaches: true,
          globPatterns: ['**/*.{js,css,html,svg,woff2}'],
          globIgnores: [
            'stats.html',
            'assets/es-*.js',
            'assets/fr-*.js',
            'courses/**/*.html',
            'resources/**/*.html',
            'modules/**/*.html',
            'sequences/**/*.html',
          ],
          // Only immutable, same-origin locale chunks may enter runtime cache.
          // Never cache authentication, database responses or arbitrary requests.
          runtimeCaching: [{
            urlPattern: ({ sameOrigin, request }) => sameOrigin && request.mode === 'navigate',
            handler: 'NetworkOnly',
            options: { precacheFallback: { fallbackURL: '/index.html' } },
          }, {
            urlPattern: ({ sameOrigin, url, request }) => sameOrigin
              && request.destination === 'script'
              && /^\/assets\/(?:es|fr)-[A-Za-z0-9_-]+\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'facodi-secondary-locales-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 6, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          }],
        },
      }),
    ],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    build: { rollupOptions: { output: {
      manualChunks(id: string) {
        // English is the eager fallback; Portuguese is loaded only when selected.
        // Both chunks remain precached for offline use (only es/fr are excluded above).
        const locale = id.match(/\/src\/i18n\/locales\/(pt|en)\.json$/)?.[1];
        if (locale) return locale;
        if (!id.includes('node_modules')) return;
        if (id.includes('@supabase/')) return 'supabase';
        if (id.includes('i18next')) return 'i18n';
      },
    } } },
  };
});
