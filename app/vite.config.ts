import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './', // relative assets: works on Netlify and on GitHub Pages (/creditdesk/)
  plugins: [react(), tailwindcss()],
  optimizeDeps: { include: ['recharts', 'react', 'react-dom', 'lucide-react'] },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any)
