import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': '/src' } },
  build: {
    rollupOptions: {
      output: {
        // Librerías pesadas en archivos propios: se cachean entre deploys y solo bajan donde se usan.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('firebase')) return 'firebase'
          if (id.includes('recharts') || id.includes('/d3-') || id.includes('victory-vendor') || id.includes('decimal.js')) return 'graficos'
          if (id.includes('xlsx')) return 'xlsx'
          if (id.includes('react-grid-layout') || id.includes('react-resizable') || id.includes('react-draggable')) return 'grid'
          // jspdf/html2canvas: sin chunk manual (se importan a demanda; forzarlos los hacía cargar al inicio)
          if (id.includes('/react/') || id.includes('react-dom') || id.includes('react-router') || id.includes('scheduler') || id.includes('zustand')) return 'react'
        },
      },
    },
  },
})
