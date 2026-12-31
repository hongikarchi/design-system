// Builds the program's server and starts it for one script alone: at a free port, with settings and a home of its
// own in the folder `at`, so that nothing of the installed program is touched.
import { execFileSync, spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { API_PATH, type OperationName } from '../../contracts/operations.ts';
import { BUILD, BUILT, ENV, FOLDER, KEPT } from '../program/rust-server.ts';
import { ROOT } from './edge.ts';
import { turn } from './turn.ts';

export interface OwnServer {
  url: string;
  ask<T>(name: OperationName, input: object): Promise<T>;
  end(): Promise<void>;
}

/** `env` is what this script's server is told besides. */
export async function ownServer(at: string, env: Record<string, string> = {}): Promise<OwnServer> {
  await turn(); // before anything is started
  if (!KEPT) execFileSync('cargo', BUILD, { cwd: FOLDER, env: ENV, stdio: 'inherit' });
  const port = await new Promise<number>((done) => {
    const free = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = free.address() as net.AddressInfo;
      free.close(() => done(port));
    });
  });
  const running = spawn(BUILT, ['--with-parent'], {
    env: {
      ...process.env,
      DESIGN_SYSTEM_PORT: String(port),
      DESIGN_SYSTEM_DATA: path.join(at, 'settings'),
      DESIGN_SYSTEM_HOME: path.join(at, 'home'),
      DESIGN_SYSTEM_PRESET: ROOT,
      ...env,
    },
    stdio: ['pipe', 'pipe', 'inherit'],
    windowsHide: true,
  });
  const ended = new Promise<void>((done) => running.once('close', () => done()));
  await new Promise((done, failed) => {
    running.stdout.once('data', done);
    running.once('error', failed);
    void ended.then(() => failed(new Error('the server ended before it was asked')));
  });
  const url = `http://127.0.0.1:${port}`;
  return {
    url,
    async ask<T>(name: OperationName, input: object): Promise<T> {
      const answer = await fetch(`${url}${API_PATH}/${name}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', connection: 'close' },
        body: JSON.stringify(input),
      });
      if (!answer.ok) throw new Error(`${name}: ${await answer.text()}`);
      return (await answer.json()) as T;
    },
    end() {
      running.stdin.end();
      return ended;
    },
  };
}
