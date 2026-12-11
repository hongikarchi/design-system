import { defineConfig } from 'vite';

/* The browser build of src/lib: one classic script, public/lib/design-system.js, that a page opened from disk can load
   (a browser does not load modules from file://). It is tracked in git so that decks open without a build step
   (docs/adr/ADR-002-browser-build-in-git.md); npm run check:lib fails when it differs from a fresh build. */
export default defineConfig({
  publicDir: false,
  build: {
    outDir: process.env.LIB_OUT_DIR || 'public/lib',
    emptyOutDir: false,
    copyPublicDir: false,
    minify: false,
    sourcemap: false,
    lib: {
      entry: 'src/lib/browser.ts',
      formats: ['iife'],
      name: 'DesignSystem',
      fileName: () => 'design-system.js',
    },
  },
});
