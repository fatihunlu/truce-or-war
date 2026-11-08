import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // Built models and sounds; see ASSETS.md.
  publicDir: fileURLToPath(new URL('../../assets/game', import.meta.url)),
  plugins: [react()],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        // Developer page for the cross-browser determinism check.
        determinism: fileURLToPath(new URL('determinism.html', import.meta.url)),
      },
    },
  },
});
