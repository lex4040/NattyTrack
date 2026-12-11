import fs from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function injectBuiltAssetsIntoSw() {
  return {
    name: 'inject-built-assets-into-sw',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'dist')
      const assetsDir = path.join(distDir, 'assets')
      const swPath = path.join(distDir, 'sw.js')
      if (!fs.existsSync(assetsDir) || !fs.existsSync(swPath)) return

      const builtFiles = fs
        .readdirSync(assetsDir)
        .map((f) => `  './assets/${f}',`)
        .join('\n')

      const swSrc = fs.readFileSync(swPath, 'utf8')
      const updated = swSrc.replace(
        "  './index.html',",
        `  './index.html',\n${builtFiles}`
      )
      fs.writeFileSync(swPath, updated, 'utf8')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), injectBuiltAssetsIntoSw()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
