import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/portfolio3js/',
  build: {
    sourcemap: true,
    // scripts/build-metrics.mjs reads this to say which files belong to
    // which floor.
    manifest: true,
  },
});
