import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from 'vitest';

/* by its path: the types of the checks are read with their own settings (tsconfig.node.json) */
const WIRE = '../scripts/check/server-wire.ts';
const { hear } = (await import(/* @vite-ignore */ WIRE)) as {
  hear(port: number): Promise<{ next(count: number): Promise<unknown[]>; stop(): void }>;
};

test('the line that keeps a stream of events open is no event', async () => {
  const server = http.createServer((_, response) => {
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    response.write('retry: 1000\n\n:\n\ndata: {"kind":"changed"}\n\n:\n\n');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const heard = await hear((server.address() as AddressInfo).port);
  expect(await heard.next(2)).toEqual(['retry: 1000', { kind: 'changed' }]);
  heard.stop();
  server.closeAllConnections();
  server.close();
});
