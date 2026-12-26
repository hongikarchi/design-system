/* Two servers side by side, on ports and settings folders of their own. `EXE` names the Rust one, `NODE_MAIN` the
   Node one; without them they are the ones built and written here. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
export const ROOT = path.resolve(import.meta.dirname, '../../..');
export const EXE =
  process.env.EXE ??
  path.join(ROOT, '.build/cargo/release/design-system-server') +
    (process.platform === 'win32' ? '.exe' : '');
const free = () =>
  new Promise<number>((done) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => done(port));
    });
  });
export async function start(
  which: 'node' | 'rust',
  env: Record<string, string> = {},
  args: string[] = [],
) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-pair-'));
  const port = await free();
  const [cmd, own] =
    which === 'node'
      ? [process.execPath, [process.env.NODE_MAIN ?? path.join(ROOT, 'server/src/main.ts')]]
      : [EXE, []];
  const child = spawn(cmd, [...own, ...args], {
    env: { ...process.env, DESIGN_SYSTEM_DATA: data, DESIGN_SYSTEM_PORT: String(port), ...env },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let err = '';
  child.stderr.on('data', (d) => (err += d));
  const line = await new Promise<string>((done, no) => {
    child.stdout.once('data', (d) => done(String(d)));
    child.once('exit', (c) => no(new Error(`${which} ended ${c}: ${err}`)));
  });
  return {
    port,
    data,
    line,
    child,
    err: () => err,
    stop: () => {
      child.kill();
      fs.rmSync(data, { recursive: true, force: true });
    },
  };
}
