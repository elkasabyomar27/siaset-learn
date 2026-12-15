import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const SUPABASE = /^https:\/\/[^/]+\.supabase\.(co|in)\//;

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': a new version waits until the learner taps Reload in the in-app toast (src/pwa/PwaUpdateToast.jsx).
      registerType: 'prompt',
      manifest: {
        name: 'SiaSet Learn',
        short_name: 'SiaSet',
        description: 'The SiaSet virtual lab: hands-on stations across scientific fields, from genetics to molecular biology. Predict, test and track your progress.',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        categories: ['education'],
        background_color: '#10283F',
        theme_color: '#10283F',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        cleanupOutdatedCaches: true,
        // Opening or focusing the app when a reminder notification is tapped.
        importScripts: ['/sw-notify.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // /auth/callback and /auth/recovery are client routes; the browser keeps the real URL (query and hash),
        // the service worker only supplies the app shell.
        navigateFallback: '/index.html',
        runtimeCaching: [
          // Auth, REST, storage, realtime and functions are never cached.
          { urlPattern: SUPABASE, handler: 'NetworkOnly' },
          { urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i, handler: 'StaleWhileRevalidate', options: { cacheName: 'google-fonts-stylesheets' } },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ],
  // The Windows execution sandbox permits file reads but rejects native realpath.
  // This project has no symlinks; keep logical paths instead of canonicalizing them.
  resolve: { preserveSymlinks: true }
});
