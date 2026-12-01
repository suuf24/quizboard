import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    // Service worker kecil: sesudah sekali dibuka dengan internet, hasil build tetap jalan di lab
    // yang jaringannya mati. Tidak ada data yang di-cache selain berkas aplikasi sendiri, dan
    // gambar lokal milik guru tetap tinggal di perangkatnya.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'icons.svg', 'contoh-gambar.svg', 'mascot.gif'],
      manifest: {
        name: 'QuizBoard',
        short_name: 'QuizBoard',
        description: 'Pemutar kuis kelas: satu soal per layar, timer, dan kunci jawaban.',
        lang: 'id',
        start_url: './',
        display: 'standalone',
        background_color: '#F4F5F1',
        theme_color: '#14181C',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,gif,woff,woff2}'],
      },
    }),
  ],
  // Relative asset paths, so the contents of dist/ can be copied anywhere: a subfolder on a
  // school PC, a USB stick, or any static host.
  base: './',
  server: {
    port: 5173,
    host: 'localhost',
  },
})
