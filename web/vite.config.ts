import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// In development the browser calls /api/... and Vite forwards it to the backend (no CORS fuss).
// A production build calls the backend directly, so its CORS_ORIGIN must allow the site serving web/dist.
export default defineConfig(({ command, mode }) => {
  // The admin backend address, from VITE_API_URL in web/.env (or the environment).
  const url = loadEnv(mode, '.', 'VITE_').VITE_API_URL
  if (!url) throw new Error('VITE_API_URL is not set. Copy web/.env.example to web/.env and set the backend address.')
  const backend = url.replace(/\/+$/, '')
  return {
    plugins: [react()],
    define: { __API_BASE__: JSON.stringify(command === 'build' ? backend : '/api') },
    server: {
      port: 5173,
      proxy: { '/api': { target: backend, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') } }
    }
  }
})
