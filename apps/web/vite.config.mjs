import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
const target = 'http://127.0.0.1:4100'
export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': target, '/docs': target, '/openapi.json': target },
  },
})
