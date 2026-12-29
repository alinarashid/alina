import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react()],
  build: {
    // three.js alone is about 560 kB and can't be split, so don't warn below 600
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      // Two pages: the main site, and the 3D workspace room (prototype).
      input: {
        main: resolve(__dirname, 'index.html'),
        workspace: resolve(__dirname, 'workspace.html'),
      },
    },
  },
})
