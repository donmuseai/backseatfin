import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// One build, served from three places:
//   admin site /           → index.html (admin, /test, /pair), and privacy.html and terms.html
//                            (/privacy, /terms: filled in by docker/30-legal-pages.sh)
//   car host /car/         → play.html (the Emby car player) and inject.js (loaded by
//                            Emby's own page). nginx strips the /car prefix.
//   Immich car host        → play.html and immich-inject.js under /_backseatfin/
//                            (immich-host.conf.template).
// base './' keeps every asset URL relative, so the same files work under all of them.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        play: path.resolve(import.meta.dirname, 'play.html'),
        privacy: path.resolve(import.meta.dirname, 'privacy.html'),
        terms: path.resolve(import.meta.dirname, 'terms.html'),
        inject: path.resolve(import.meta.dirname, 'src/inject/main.ts'),
        'immich-inject': path.resolve(import.meta.dirname, 'src/immich/inject.ts'),
      },
      output: {
        // Emby's page (/car/inject.js) and Immich's reference these by a fixed name (no hash).
        entryFileNames: (chunk) => (['inject', 'immich-inject'].includes(chunk.name) ? '[name].js' : 'assets/[name]-[hash].js'),
      },
    },
  },
  server: {
    proxy: {
      '/api': { target: 'http://localhost:8000', ws: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Well above Testing Library's 5 s wait (src/test/setup.ts): a test whose screen is
    // slow under the full suite's load should finish, not hit this first.
    testTimeout: 15_000,
  },
})
