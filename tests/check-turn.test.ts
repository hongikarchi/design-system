/// <reference types="node" />
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, expect, test } from 'vitest';

// scripts/check/turn.ts: runs take turns across processes, in the order they asked, and a run that crashes or hangs
// does not keep the others waiting. Each test uses a port of its own, so a real check run beside it is not touched.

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

test('what a run starts goes in under its turn', async () => {
  const port = await freePort();
  const child = `const { spawnSync } = await import('node:child_process'); const r = spawnSync(process.execPath, ['--input-type=module', '-e', "import { turn } from '${TURN}'; await turn(); console.log('child in')"], { encoding: 'utf8' }); console.log(r.stdout + r.stderr)`;
  const run = start(port, 'parent', child);
  expect(await run.ended).toBe(0);
  expect(run.text).toContain('child in');
  expect(run.text).not.toContain('waiting');
}, 60_000);

test('a port held by another program stops no check', async () => {
  const port = await freePort();
  const other = net.createServer((s) => s.end('hello')).listen(port, '127.0.0.1');
  running.push({ kill: () => void other.close() });
  const run = start(port, 'check', '');
  expect(await run.ended).toBe(0);
  expect(run.text).toContain('running without a turn');
}, 60_000);
