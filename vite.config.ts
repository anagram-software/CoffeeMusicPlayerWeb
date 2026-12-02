/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

// Last.fm's playlist JSON and Spotify's playlist embed page have no CORS
// headers, so the app fetches them through these same-origin paths. Mirrors the
// /lastfm/station/ and /spotify/embed/playlist/ locations in docker/nginx.conf.
const importProxy = {
  '/lastfm/station/': {
    target: 'https://www.last.fm',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/lastfm\/station\//, '/player/station/user/'),
  },
  '/spotify/embed/playlist/': {
    target: 'https://open.spotify.com',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/spotify\/embed\/playlist\//, '/embed/playlist/'),
    headers: { Cookie: '' },
  },
}

// https://vite.dev/config/
export default defineConfig({
  server: { proxy: importProxy },
  preview: { proxy: importProxy },
  plugins: [
    // Must come before react(): generates src/routeTree.gen.ts from src/routes/
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
