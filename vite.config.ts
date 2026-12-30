import { defineConfig } from 'vite';

/** PROTOTYPE: draws the game in one of the styles in `prototypes/art-styles/`. */
const style = process.env.LANKA_STYLE;
/** Not written in the import itself, or Vite would look for it in the Docker build too, which has no prototypes. */
const overlay = new URL('./prototypes/art-styles/overlay.ts', import.meta.url).href;
const plugins = style ? [(await import(overlay)).styleOverlay(style)] : [];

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
