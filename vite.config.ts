import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Inline every piece image (the largest is ~5 KB) so the first board needs no extra requests.
  build: { assetsInlineLimit: 8192 },
  base: './',
  server: { port: 5173 },
});
