import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  server: {
    port: 5174,     // dev server port
    host: true,     // allow LAN access (optional)
    // strictPort: true, // uncomment to fail instead of auto-switching if taken
  },
  preview: {
    port: 5500,     // vite preview port (npm run preview)
    host: true
  }
})
