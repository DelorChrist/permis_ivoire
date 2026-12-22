import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'favicon-round.png', 'logo.png', 'banner-road.jpg', 'hero-learner.jpg', 'icons/*.png', 'signs/**/*'],
      manifest: {
        name: 'Permis Ivoire : Code de la Route',
        short_name: 'Permis Ivoire',
        description:
          "Apprenez • Révisez • Réussissez le code de la route à partir du livret officiel.",
        lang: 'fr',
        theme_color: '#062A52',
        background_color: '#F5F7FA',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        categories: ['education', 'games'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2,json}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\.(?:png|svg|webp|jpg|jpeg)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'signs-assets',
              expiration: {
                maxEntries: 400,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          vendor: ['react', 'react-dom', 'react-router-dom', 'zustand', 'zod'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './tests/setup.ts',
  },
});
