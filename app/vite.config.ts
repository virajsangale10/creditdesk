import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: { include: ['recharts', 'react', 'react-dom', 'lucide-react'] },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
} as any)
