import { defineConfig } from 'vite';

/** PROTOTYPE: draws the game in one of the styles in `prototypes/art-styles/`. */
const style = process.env.LANKA_STYLE;
const plugins = style ? [(await import('./prototypes/art-styles/overlay.ts')).styleOverlay(style)] : [];

export default defineConfig({
  root: 'src/client',
  plugins,
  build: {
    outDir: '../../dist/client',
    emptyOutDir: true,
    // Phaser alone is over the default limit; it is loaded only when a Match starts.
    chunkSizeWarningLimit: 2000,
  },
});
