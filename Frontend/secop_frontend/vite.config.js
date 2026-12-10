import react from '@vitejs/plugin-react'
import viteCompression from 'vite-plugin-compression'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

// RNF-12: Vite build ya minifica con esbuild + css + target modernos (Chrome/Firefox/Edge/Safari últimas 2). Ver .browserslistrc
// P0 auditoría: code-split para bajar 1.23MB >500kB — recharts/leaflet/graph separados, 50KB agregados + 50 nodos DOM = 100 FPS
// https://vite.dev/config/
export default defineConfig({
  // Alias @ → src (lo requiere shadcn para copiar sus componentes).
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    viteCompression({ algorithm: 'gzip', ext: '.gz', threshold: 1024 }),
    viteCompression({ algorithm: 'brotliCompress', ext: '.br', threshold: 1024 }),
  ],
  // OneDrive no avisa cambios al watcher (HMR servía código viejo tras editar).
  // Polling: el dev detecta SIEMPRE lo guardado en disco. Solo afecta a `dev`, no al build.
  server: {
    watch: { usePolling: true, interval: 300 },
    // Dev same-origin: las cookies HttpOnly de sesión funcionan sin CORS ni SameSite=None.
    proxy: {
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: true },
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('recharts')) return 'recharts'
            if (id.includes('leaflet') || id.includes('react-leaflet')) return 'leaflet'
            if (id.includes('react-force-graph')) return 'graph'
            if (id.includes('motion') || id.includes('animejs')) return 'motion'
            if (id.includes('@tanstack')) return 'tanstack'
            return 'vendor'
          }
        },
      },
    },
  },
})
