import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const ikon = [{ src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' }]

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': versi baru tidak memutus pekerjaan di HP; pengguna memilih kapan memperbarui.
      registerType: 'prompt',
      includeAssets: ['pwa-192x192.png', 'pwa-512x512.png', 'brand/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Wargaku - Administrasi Warga',
        short_name: 'Wargaku',
        description: 'Aplikasi Administrasi Warga RT/RW',
        lang: 'id',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        categories: ['productivity', 'utilities'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
        shortcuts: [
          { name: 'Terima Iuran', short_name: 'Iuran', url: '/tarik-kas', icons: ikon },
          { name: 'Pengajuan Surat', short_name: 'Surat', url: '/surat-online/pengajuan', icons: ikon },
        ],
      },
    }),
  ],
})
