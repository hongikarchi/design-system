/// <reference types="node" />
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, expect, test } from 'vitest';

// scripts/check/turn.ts: runs take turns across processes, in the order they asked, a run that is busy in one long step
// is waited for (issue #448), and a run that crashes or hangs does not keep the others waiting. Each test uses a port of its own, so a real check run beside it is not touched.

const TURN = pathToFileURL(path.resolve('scripts/check/turn.ts')).href;
const running: { kill(): void }[] = [];
afterEach(() => running.splice(0).forEach((r) => r.kill()));

const freePort = () =>
  new Promise<number>((done) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => done(port));
    });
  });

/** A run of its own: takes the turn, says so, and does `work`. */
function start(port: number, name: string, work: string, longest = 60_000) {
  const env: NodeJS.ProcessEnv = { ...process.env, DESIGN_SYSTEM_TURN_PORT: String(port) };
  delete env.DESIGN_SYSTEM_TURN_HELD;
  const code = `import { turn } from '${TURN}'; await turn(${longest}, '${name}'); console.log('in'); ${work}; console.log('out');`;
  const c = spawn(process.execPath, ['--input-type=module', '-e', code], { env });
  const run = {
    text: '',
    ended: new Promise<number | null>((done) => c.on('close', done)),
    kill: () => void c.kill('SIGKILL'),
    go: () => void c.stdin.write('.'),
    /** Until it has said `what`. */
    async says(what: string) {
      for (let i = 0; i < 1500 && !run.text.includes(what); i += 1)
        await new Promise((r) => setTimeout(r, 20));
      expect(run.text).toContain(what);
    },
  };
  for (const s of [c.stdout, c.stderr]) s.on('data', (d) => (run.text += String(d)));
  running.push(run);
  return run;
}
const FOREVER = 'await new Promise((r) => setTimeout(r, 1e8))';
/** One step that lets nothing else of the main thread run, as a spawnSync does; `go` ends it. */
const BUSY = "(await import('node:fs')).readSync(0, Buffer.alloc(1))";

test('runs go one after another, in the order they asked', async () => {
  const port = await freePort();
  const order: string[] = [];
  const first = start(port, 'first', FOREVER);
  await first.says('in');
  const second = start(port, 'second', 'await new Promise((r) => setTimeout(r, 300))');
  await second.says('waiting for first');
  const third = start(port, 'third', '');
  await third.says('1 before this one in the line');
  second.ended.then(() => order.push('second'));
  third.ended.then(() => order.push('third'));
  expect(second.text + third.text).not.toMatch(/^in$/m);
  first.kill(); // a crash: nothing is tidied up
  expect(await second.ended).toBe(0);
  expect(await third.ended).toBe(0);
  expect(order).toEqual(['second', 'third']);
}, 60_000);

test('a run that hangs gives its turn up', async () => {
  const port = await freePort();
  const hung = start(port, 'hung', FOREVER, 1500);
  await hung.says('in');
  const next = start(port, 'next', '');
  expect(await next.ended).toBe(0);
  expect(await hung.ended).toBe(1);
}, 60_000);

test('a run busy in one long step says so, and is waited for', async () => {
  const port = await freePort();
  const first = start(port, 'first', BUSY);
  await first.says('in');
  const second = start(port, 'second', '');
  await second.says('waiting for first');
  expect(second.text).not.toMatch(/^in$/m);
  first.go();
  expect(await second.ended).toBe(0);
  expect(second.text).toContain('this run’s turn');
}, 60_000);

test('a run that is busy past its longest time is ended', async () => {
  const port = await freePort();
  const hung = start(port, 'hung', BUSY, 500);
  await hung.says('in');
  const next = start(port, 'next', '');
  expect(await next.ended).toBe(0);
  expect(next.text).not.toContain('without a turn');
  expect(hung.text).toContain('not done after');
}, 60_000);

test('a run that ends before it answered was a run: a busy one with an older turn.ts does so', async () => {
  const port = await freePort();
  const old = net.createServer((s) => {
    s.resetAndDestroy(); // what the system does with a connection nobody took when the process ends
    old.close();
  });
  await new Promise<void>((done) => old.listen(port, '127.0.0.1', done));
  const next = start(port, 'next', '');
  expect(await next.ended).toBe(0);
  expect(next.text).toContain('this run’s turn');
}, 60_000);

test('what a run starts goes in under its turn', async () => {
  const port = await freePort();
  const child = `const { spawnSync } = await import('node:child_process'); const r = spawnSync(process.execPath, ['--input-type=module', '-e', "import { turn } from '${TURN}'; await turn(); console.log('child in')"], { encoding: 'utf8' }); console.log(r.stdout + r.stderr)`;
  const run = start(port, 'parent', child);
  expect(await run.ended).toBe(0);
  expect(run.text).toContain('child in');
  expect(run.text).not.toContain('waiting');
}, 60_000);

test.each([
  ['answers something else', (s: net.Socket) => void s.end('hello')],
  ['cuts every connection', (s: net.Socket) => void s.resetAndDestroy()],
])(
  'a port held by another program that %s stops no check',
  async (_, answer) => {
    const port = await freePort();
    const other = net.createServer(answer).listen(port, '127.0.0.1');
    running.push({ kill: () => void other.close() });
    const run = start(port, 'check', '');
    expect(await run.ended).toBe(0);
    expect(run.text).toContain('running without a turn');
  },
  60_000,
);
