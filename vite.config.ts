import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/client',
  build: {
    outDir: '../../dist/client',
    emptyOutDir: true,
    // Phaser alone is over the default limit; it is loaded only when a Match starts.
    chunkSizeWarningLimit: 2000,
  },
});
