import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const pwaManifest = {
  id: '/',
  name: 'Table Tap — Digital Menu & QR Ordering',
  short_name: 'Table Tap',
  description:
    'Scan table QR codes to browse digital menus and place orders without an account. Built for modern restaurants and shop owners.',
  theme_color: '#0B0D11',
  background_color: '#0B0D11',
  display: 'standalone' as const,
  orientation: 'portrait-primary' as const,
  start_url: '/',
  scope: '/',
  icons: [
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Serve manifest.webmanifest and a lightweight HMR-free /sw.js in dev without
      // vite-plugin-pwa's dev SW HMR script, which triggers SendBeforeConnectError
      // under Vite 8 when the HMR socket is disabled or not yet connected.
      {
        name: 'serve-dev-pwa-manifest',
        apply: 'serve',
        transformIndexHtml(html: string) {
          if (html.includes('rel="manifest"')) {
            return html;
          }
          return html.replace(
            '</head>',
            '    <link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials" />\n  </head>'
          );
        },
        configureServer(server) {
          const devServiceWorker = [
            "self.addEventListener('install', () => {",
            '  self.skipWaiting();',
            '});',
            "self.addEventListener('activate', (event) => {",
            '  event.waitUntil(self.clients.claim());',
            '});',
            "self.addEventListener('fetch', (event) => {",
            '  const req = event.request;',
            "  if (req.method !== 'GET') return;",
            '  const url = new URL(req.url);',
            '  if (url.origin !== self.location.origin) return;',
            "  if (url.pathname.startsWith('/__') || url.pathname.startsWith('/@')) return;",
            "  if (url.pathname === '/sw.js' || url.pathname === '/manifest.webmanifest') return;",
            "  if (req.mode === 'navigate') {",
            '    event.respondWith(fetch(req));',
            '  }',
            '});',
            "self.addEventListener('notificationclick', (event) => {",
            '  event.notification.close();',
            "  const targetUrl = (event.notification.data && event.notification.data.url) || '/';",
            '  event.waitUntil(',
            "    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {",
            '      for (const client of clientList) {',
            "        if (client.url.startsWith(self.location.origin) && 'focus' in client) {",
            '          return client.focus();',
            '        }',
            '      }',
            '      if (self.clients.openWindow) {',
            '        return self.clients.openWindow(targetUrl);',
            '      }',
            '      return undefined;',
            '    })',
            '  );',
            '});',
          ].join('\n');
          server.middlewares.use((req, res, next) => {
            const pathname = req.url?.split('?')[0];
            if (pathname === '/manifest.webmanifest') {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-cache');
              res.end(JSON.stringify(pwaManifest));
              return;
            }
            if (pathname === '/sw.js') {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
              res.setHeader('Service-Worker-Allowed', '/');
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
              res.end(devServiceWorker);
              return;
            }
            next();
          });
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        useCredentials: true,
        manifest: pwaManifest,
        workbox: {
          importScripts: ['/sw-notifications.js'],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/__\/auth/, /^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/src\/assets\/images\/.*\.(?:jpg|jpeg|png|webp)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'tabletap-menu-images',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
