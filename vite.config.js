import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Relative base: works at a domain root (Firebase Hosting) and in a
  // sub-folder (GitHub Pages: https://<user>.github.io/<repo>/).
  base: './',
  build: { chunkSizeWarningLimit: 1500 },
});
