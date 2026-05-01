import { defineConfig } from '@tanstack/start/config'

export default defineConfig({
  server: {
    // Netlify preset for deployment on Netlify
    preset: 'netlify',
  },
  vite: {
    // Keep existing vite config from vite.config.ts
  },
})
