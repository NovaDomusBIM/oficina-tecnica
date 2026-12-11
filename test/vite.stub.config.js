// Build de PRUEBA: misma app, pero con services/firebase reemplazado por un stub
// en memoria con datos falsos. No toca Firestore. Uso: npm run test:build
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
export default defineConfig({
  root: here,
  publicDir: path.join(here, '../public'),
  plugins: [react()],
  resolve: { alias: [{ find: /^.*\/services\/firebase$/, replacement: path.join(here, 'stub-firebase.js') }] },
  build: { outDir: path.join(here, '../dist-stub'), emptyOutDir: true, sourcemap: true, minify: false, chunkSizeWarningLimit: 9000 },
})
