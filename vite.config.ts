import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { offline } from './tools/build/offline'

export default defineConfig({
  // Tương đối để chạy được ở cả máy nhà lẫn <user>.github.io/<repo>/
  base: './',
  plugins: [react(), offline()],
  build: { target: 'es2023', chunkSizeWarningLimit: 1600 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
})
