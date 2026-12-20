import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: { chunkSizeWarningLimit: 800 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Latin woff2 only: every browser that can install the app reads woff2, and the other subsets would bloat the precache.
      workbox: {
        // Push and notificationclick handlers for the optional lock-screen rest alert (public/push-sw.js).
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,webmanifest}', 'assets/*-latin-[0-9]*.woff2'],
      },
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Plates',
        short_name: 'Plates',
        description: 'Gamified workout tracker',
        display: 'standalone',
        background_color: '#ECEFF1',
        theme_color: '#ECEFF1',
        // Long-press shortcuts where the platform supports them (Android, desktop). iOS ignores this; see You > Shortcuts.
        shortcuts: [
          { name: 'Start workout', url: '/#/start' },
          { name: 'Rest day', url: '/#/rest-day' },
        ],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})
