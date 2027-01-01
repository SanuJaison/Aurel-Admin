import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, existsSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ command, mode }) => {
  if (command === 'build') return { plugins: [react()] }
  const sibling = fileURLToPath(new URL('../backend/.env', import.meta.url))
  const port = Number(
    loadEnv(mode, process.cwd(), 'API_').API_PORT ||
      (existsSync(sibling) && parseEnv(readFileSync(sibling, 'utf8')).PORT) ||
      4100,
  )
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid API_PORT')
  const options = {
    port: 5174,
    strictPort: true,
    proxy: { '/api/admin': { target: 'http://127.0.0.1:' + port } },
  }
  return { plugins: [react()], server: options, preview: options }
})
