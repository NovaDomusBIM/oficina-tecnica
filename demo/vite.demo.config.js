// Build de DEMO: la misma app, con services/firebase reemplazado por una base
// en memoria con datos inventados. Uso: npm run demo  /  npm run build:demo
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
export default defineConfig({
  root: here,
  publicDir: path.join(here, '../public'),
  plugins: [react()],
  resolve: { alias: [{ find: /^.*\/services\/firebase$/, replacement: path.join(here, '../test/stub-firebase.js') }] },
  build: { outDir: path.join(here, '../dist-demo'), emptyOutDir: true, chunkSizeWarningLimit: 9000 },
})
