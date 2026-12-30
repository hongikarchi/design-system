import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { API_PATH } from './contracts/operations.ts';
import { programServer, serverUrl as server } from './scripts/program-server.ts';

export default defineConfig({
  plugins: [react(), programServer()],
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
    // a worker per core (20 here) fills the memory of a PC where several worktrees test at once
    maxWorkers: 4,
    projects: [
      {
        extends: true,
        test: {
          name: 'screens',
          include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
          exclude: ['tests/server/**'],
        },
      },
      // these start the program's server, as Cargo built it, and wait for it: `npm run test:server`
      {
        extends: true,
        test: { name: 'server', include: ['tests/server/*.test.ts'], testTimeout: 30_000 },
      },
    ],
  },
});
