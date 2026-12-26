import { spawn } from 'node:child_process';
import net from 'node:net';
import { onTestFinished } from 'vitest';
import {
  API_PATH,
  ApiError,
  type ApiErrorBody,
  type OperationName,
  type ProgramEvent,
} from '../../contracts/operations.ts';

/* Another server than this code, held to the same tests, as one in another language is while it is made
   (docs/rust-server.md, "How the two are compared"). Either variable names an executable or a main.ts. */

/** Asked instead of this code: the whole of a test is that server's. */
export const INSTEAD = process.env.DESIGN_SYSTEM_SERVER;
/** Asked as well, on the same folder, for whatever writes nothing there: it has to give the same answer. */
export const BESIDE = process.env.DESIGN_SYSTEM_BESIDE;

/** What a server not finished yet gives for an operation it does not have: status 501. */
export const NOT_THERE = Symbol('not there yet');

export interface OtherServer {
  url: string;
  ask(name: OperationName, input: object): Promise<unknown>;
  /** Listens to its events; returns what stops it. */
  listen(listener: (event: ProgramEvent) => void): Promise<() => void>;
}

const freePort = (): Promise<number> =>
  new Promise((done) => {
    const taken = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = taken.address() as net.AddressInfo;
      taken.close(() => done(port));
    });
  });

/** Starts it for one test, with a settings folder and a preset of the test's own. */
export async function startOther(
  server: string,
  settings: string,
  preset: string,
): Promise<OtherServer> {
  const port = await freePort();
  const script = /\.[cm]?[jt]s$/.test(server);
  const running = spawn(
    script ? process.execPath : server,
    [...(script ? [server] : []), '--with-parent'],
    {
      env: {
        ...process.env,
        DESIGN_SYSTEM_PORT: String(port),
        DESIGN_SYSTEM_DATA: settings,
        DESIGN_SYSTEM_PRESET: preset,
      },
      stdio: ['pipe', 'pipe', 'inherit'],
    },
  );
  const ended = new Promise<void>((done) => running.once('exit', () => done()));
  onTestFinished(async () => {
    running.stdin.end();
    await ended;
  });
  await new Promise<void>((done, failed) => {
    running.stdout.once('data', () => done());
    running.once('error', failed);
    void ended.then(() => failed(new Error(`${server} ended before it was asked`)));
  });
  const url = `http://127.0.0.1:${port}`;
  const api = url + API_PATH;
  return {
    url,
    async ask(name, input) {
      const answer = await fetch(`${api}/${name}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', connection: 'close' },
        body: JSON.stringify(input),
      });
      if (answer.status === 501) return NOT_THERE;
      const said: unknown = await answer.json();
      if (answer.ok) return said;
      const { code, message, list, next, reason } = said as ApiErrorBody;
      throw new ApiError(code, message, list, next, reason);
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
