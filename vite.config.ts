import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Payment API from `npm run server` (set PAYMENT_API_URL if it runs on another port)
    proxy: {
      '/api': process.env.PAYMENT_API_URL ?? 'http://localhost:3001',
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  esbuild: {
    target: 'es2020',
    supported: {
      'import-assertions': false,
    },
  },
  define: {
    global: 'globalThis',
  },
  optimizeDeps: {
    exclude: ['@base-org/account'],
    include: ['@coinbase/wallet-sdk', 'ethers']
  }
})
