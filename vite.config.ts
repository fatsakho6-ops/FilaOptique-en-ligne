import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { geminiTryOnServerPlugin } from './server/geminiTryOnMiddleware'

export default defineConfig({
  plugins: [react(), tailwindcss(), geminiTryOnServerPlugin()],
})
