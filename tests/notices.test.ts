/// <reference types="node" />
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// scripts/program/notices.ts, by its address: what it imports itself is named as Node wants it, not as the page does
const NOTICES = pathToFileURL(path.resolve('scripts/program/notices.ts')).href;
const { fetched } = (await import(NOTICES)) as {
  fetched: (name: string, address: string) => Promise<{ text: string }>;
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** What comes of asking for a licence when the server gives these one after the other, and how often it was asked. */
async function asked(...answers: (Response | Error)[]) {
  const ask = vi.fn(async () => {
    const next = answers.shift()!;
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal('fetch', ask);
  const came = fetched('A', 'https://x.example/LICENSE').then(
    ({ text }) => text,
    (error: Error) => error.message,
  );
  await vi.runAllTimersAsync();
  return [await came, ask.mock.calls.length];
}
const busy = (status = 503) => new Response('', { status });
const broken = () => new TypeError('fetch failed', { cause: new Error('ECONNRESET') });
/** An answer that breaks off in the middle of its text. */
const half = () =>
  new Response(new ReadableStream({ start: (to) => to.error(new TypeError('terminated')) }));

test('a licence is asked for again when the server is busy or the connection breaks', async () => {
  expect(await asked(new Response('MIT'))).toEqual(['MIT', 1]);
  expect(await asked(busy(), new Response('MIT'))).toEqual(['MIT', 2]);
  expect(await asked(busy(429), broken(), half(), new Response('MIT'))).toEqual(['MIT', 4]);
});

test('without one the build stops: at once when it is not there, else after four times', async () => {
  const none = 'no licence at https://x.example/LICENSE: ';
  expect(await asked(busy(404))).toEqual([`${none}404`, 1]);
  expect(await asked(busy(), busy(), busy(), busy(502))).toEqual([`${none}502`, 4]);
  expect(await asked(broken(), broken(), broken(), broken())).toEqual([
    `${none}Error: ECONNRESET`,
    4,
  ]);
});
