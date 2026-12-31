import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { onTestFinished } from 'vitest';
import {
  API_PATH,
  ApiError,
  type ApiErrorBody,
  type OperationName,
  type PageAddress,
  type ProgramEvent,
} from '../../contracts/operations.ts';
import { BUILT } from '../../scripts/program/rust-server.ts';

/** The server that is asked: the one Cargo built, or the executable DESIGN_SYSTEM_SERVER names. */
export const SERVER = path.resolve(process.env.DESIGN_SYSTEM_SERVER || BUILT);

export interface RunningServer {
  url: string;
  port: number;
  ask(name: OperationName, input: object): Promise<unknown>;
  /** Where the pages are that are compared: what every path there begins with. */
  pages(): Promise<string>;
  /** Listens to its events; returns what stops it. */
  listen(listener: (event: ProgramEvent) => void): Promise<() => void>;
  /** Ends it as its window does; gives its exit code. */
  end(): Promise<number | null>;
}

export const freePort = (): Promise<number> =>
  new Promise((done) => {
    const taken = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = taken.address() as net.AddressInfo;
      taken.close(() => done(port));
    });
  });

/** Starts it, and gives the address it says it is at. It is a test's own: DESIGN_SYSTEM_DATA is always given. */
export async function startServer(
  env: { DESIGN_SYSTEM_DATA: string } & Record<string, string>,
): Promise<RunningServer> {
  const running = spawn(SERVER, ['--with-parent'], {
    env: { ...process.env, DESIGN_SYSTEM_PORT: String(await freePort()), ...env },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const ended = new Promise<number | null>((done) => running.once('exit', done));
  const end = (): Promise<number | null> => {
    running.stdin.end();
    return ended;
  };
  onTestFinished(async () => void (await end()));
  const said = await new Promise<string>((done, failed) => {
    running.stdout.once('data', (line: Buffer) => done(String(line)));
    running.once('error', failed);
    void ended.then(() => failed(new Error(`${SERVER} ended before it was asked`)));
  });
  const url = /http:\S+/.exec(said)![0];
  const api = url + API_PATH;
  return {
    url,
    port: Number(new URL(url).port),
    end,
    async ask(name, input) {
      const answer = await fetch(`${api}/${name}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', connection: 'close' },
        body: JSON.stringify(input),
      });
      const said: unknown = await answer.json();
      if (answer.ok) return said;
      const { code, message, list, next, reason } = said as ApiErrorBody;
      throw new ApiError(code, message, list, next, reason);
    },
    async pages() {
      const { port, key } = (await (await fetch(`${api}/page_address`)).json()) as PageAddress;
      return `http://127.0.0.1:${port}/${key}`;
    },
    async listen(listener) {
      const stop = new AbortController();
      const stream = await fetch(`${api}/events`, { signal: stop.signal });
      void (async () => {
        let text = '';
        for await (const piece of stream.body!.pipeThrough(new TextDecoderStream())) {
          const lines = (text + piece).split('\n');
          text = lines.pop()!;
          for (const line of lines)
            if (line.startsWith('data: ')) listener(JSON.parse(line.slice(6)) as ProgramEvent);
        }
      })().catch(() => undefined); // stopped
      return () => stop.abort();
    },
  };
}
