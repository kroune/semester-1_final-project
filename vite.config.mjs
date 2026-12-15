import { defineConfig } from 'vite'

const apiOrigin = process.env.API_ORIGIN || 'http://127.0.0.1:3000'

export default defineConfig({
  build: { assetsInlineLimit: 0 },
  server: {
    host: '127.0.0.1',
    proxy: { '/api': apiOrigin },
  },
  preview: {
    host: '127.0.0.1',
    proxy: { '/api': apiOrigin },
  },
})
