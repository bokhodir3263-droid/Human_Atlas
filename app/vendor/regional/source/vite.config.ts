// Human Atlas adaptation of Live Anatomy Atlas, 2026-12-19. GPL-3.0-or-later.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react()],
  build: { rollupOptions: { output: { entryFileNames: 'viewer.js', assetFileNames: '[name][extname]' } } },
});
