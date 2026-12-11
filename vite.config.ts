import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // the catalogue carries every system and topic in one chunk (about 640 kB); that is expected
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    // tokens.test.ts reads the value files as text; without this a test sees every CSS file as empty.
    css: true,
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
