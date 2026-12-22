import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

// نسخة الديمو: npm run build:demo → dist/demo (بيانات وهمية جوه المتصفح، من غير Supabase)
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
  base: demo ? '/ST.Mary/demo/' : '/ST.Mary/',
  ...(demo ? {
    build: { outDir: 'dist/demo', emptyOutDir: false },
    resolve: {
      alias: {
        '@supabase/supabase-js': fileURLToPath(new URL('./src/demo/fakeSupabase.js', import.meta.url)),
        'virtual:pwa-register': fileURLToPath(new URL('./src/demo/pwaStub.js', import.meta.url))
      }
    }
  } : {}),
  plugins: [
    react(),
    tailwindcss(),
    !demo && VitePWA({
      registerType: 'prompt',
      injectRegister: false, // التسجيل والتحديث التلقائي في src/lib/pwaUpdate.js
      includeAssets: ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32x32.png'],
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        importScripts: ['push-sw.js'],
        navigateFallback: '/ST.Mary/index.html',
        navigateFallbackDenylist: [/\/ST\.Mary\/demo\//], // الديمو ليه صفحته الخاصة
        // الخط والأيقونات تفضل شغالة حتى لو النت ضعيف أو مقطوع
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: {
        id: '/ST.Mary/',
        scope: '/ST.Mary/',
        start_url: '/ST.Mary/',
        name: 'منظومة الكنيسة الإلكترونية - السيدة العذراء',
        short_name: 'السيدة العذراء',
        description: 'منظومة إدارة الكنيسة والخدمات والاعترافات',
        theme_color: '#7a1c24',
        background_color: '#f6f4ef',
        categories: ['lifestyle', 'productivity'],
        display: 'standalone',
        dir: 'rtl',
        lang: 'ar',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ].filter(Boolean)
  };
});
