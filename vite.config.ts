import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { API_PATH, PORT } from './contracts/operations.ts';

// the program's server, started beside Vite with `npm run dev:server` (docs/adr/ADR-009-the-server-part.md)
const server = `http://127.0.0.1:${Number(process.env.DESIGN_SYSTEM_PORT) || PORT}`;

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      [API_PATH]: {
        target: server,
        changeOrigin: true,
        configure: (proxy) =>
          proxy.on('proxyReq', (passed, request) => {
            // this page's own calls are the server's own; any other page keeps its Origin and is refused there
            if (request.headers.origin === `http://${request.headers.host}`)
              passed.setHeader('origin', server);
          }),
      },
    },
  },
  // the catalogue carries every system and topic in one chunk (about 640 kB); that is expected
  build: { chunkSizeWarningLimit: 1000 },
  test: {
    // tokens.test.ts reads the value files as text; without this a test sees every CSS file as empty.
    css: true,
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
