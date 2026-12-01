import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5190, strictPort: true },
  preview: { port: 4190, strictPort: true },
  // The budget that matters is initial JS gzip ≤ 450 kB (NFR-03), enforced by `npm run check:bundle`
  // (~381 kB in TKT-006). Vite's warning measures minified size, so it is raised to the real minified size.
  build: { chunkSizeWarningLimit: 1500 },
});
