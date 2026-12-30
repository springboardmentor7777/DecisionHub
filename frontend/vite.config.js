
// import { resolve } from 'node:path'
// import { fileURLToPath } from 'node:url'
// import { defineConfig } from 'vite'
// import react from '@vitejs/plugin-react'
// import tailwindcss from '@tailwindcss/vite'

// const frontendRoot = fileURLToPath(new URL('.', import.meta.url))

// export default defineConfig({
//   plugins: [react(), tailwindcss()],
//   build: {
//     rollupOptions: {
//       input: {
//         main: resolve(frontendRoot, 'index.html'),
//         dashboard: resolve(frontendRoot, 'Dashboard.html'),
//       },
//     },
//   },
// })

import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const frontendRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],

  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },

  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    globals: true,
  },

  build: {
    rollupOptions: {
      input: {
        main: resolve(frontendRoot, 'index.html'),
        dashboard: resolve(frontendRoot, 'Dashboard.html'),
      },
    },
  },
})