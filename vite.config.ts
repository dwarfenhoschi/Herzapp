import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// base is set for GitHub Pages (https://<user>.github.io/herzapp/)
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'push-sw.js'],
      workbox: { importScripts: ['push-sw.js'] },
      manifest: {
        name: 'Mäuschen & Herz',
        short_name: 'Herz',
        description: 'Unsere gemeinsame App für Küche, Listen, RADAR und Liebe',
        lang: 'de',
        theme_color: '#e11d48',
        background_color: '#fff1f2',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
