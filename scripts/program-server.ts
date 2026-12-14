// Starts the program's server (server/) together with Vite's development server, so that `npm run dev` and
// open-catalog.cmd bring up the whole program (docs/adr/ADR-009-the-server-part.md). Not in Vite's other modes: `sample`
// shows the screens on sample content, without a server.
//
// The port is the program's one fixed port (ADR-004), or DESIGN_SYSTEM_PORT. What holds it is told apart:
//   this checkout's own server, started by another window: it is shared, and started here when that window closes
//   anything else: the screen is told (`port_taken`), and the server starts as soon as the port is free
import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { API_PATH, PORT, type AiAccess, type ApiErrorBody } from '../contracts/operations.ts';
import { CHECKOUT, CHECKOUT_HEADER } from '../server/src/checkout.ts';

const port = Number(process.env.DESIGN_SYSTEM_PORT) || PORT;
export const serverUrl = `http://127.0.0.1:${port}`;
const MAIN = path.resolve(fileURLToPath(import.meta.url), '..', '..', 'server', 'src', 'main.ts');

type Holder = 'us' | 'another' | 'nobody';
/** Who answers at the port. */
async function holder(): Promise<Holder> {
  const taken = await new Promise<boolean>((done) => {
    const socket = net.connect(port, '127.0.0.1');
    const end = (answer: boolean) => {
      socket.destroy();
      done(answer);
    };
    socket.setTimeout(1000, () => end(true));
    socket.on('connect', () => end(true)).on('error', () => end(false));
  });
  if (!taken) return 'nobody';
  try {
    const signal = AbortSignal.timeout(2000);
    const answer = await fetch(`${serverUrl}${API_PATH}/ai_access`, { signal });
    await answer.body?.cancel();
    return answer.headers.get(CHECKOUT_HEADER) === CHECKOUT ? 'us' : 'another';
  } catch {
    return 'another';
  }
}

export function programServer(): Plugin {
  return {
    name: 'program-server',
    apply: (_, { command, mode, isPreview }) =>
      command === 'serve' && mode === 'development' && !isPreview,
    configureServer(vite) {
      let child: ChildProcess | null = null;
      let state: 'starting' | 'ready' | NonNullable<AiAccess['why']> = 'starting';
      let said = '';
      let closed = false;
      const { logger } = vite.config;
      const say = (line: string): void => {
        if (line !== said) logger.warn(line);
        said = line;
      };

      const start = (): void => {
        // its input stays open as long as this process lives: the server ends with it, however it ends
        const started = spawn(process.execPath, [MAIN, '--with-parent'], {
          stdio: ['pipe', 'inherit', 'inherit'],
          windowsHide: true,
        });
        child = started;
        const gone = (): void => {
          if (child === started) child = null;
        };
        started.on('exit', gone).on('error', gone);
      };
      const look = async (): Promise<void> => {
        const who = await holder();
        if (closed) return;
        if (who === 'us') {
          state = 'ready';
          said = '';
        } else if (who === 'another') {
          state = 'port_taken';
          say(
            `Port ${port} is taken by another program or another checkout: the program's server is off. ` +
              'Set DESIGN_SYSTEM_PORT (and DESIGN_SYSTEM_DATA) for a second copy, or run `npm run dev:sample`.',
          );
        } else if (!child) {
          if (state !== 'starting') state = 'not_running';
          start();
        }
      };
      let looking = look();
      const timer = setInterval(() => {
        looking = look();
      }, 1000);
      const end = (): void => {
        closed = true;
        clearInterval(timer);
        child?.kill();
      };
      vite.httpServer?.on('close', end);
      process.on('exit', end);

      vite.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith(API_PATH + '/')) return next();
        void (async () => {
          // a page opened together with the server waits for it
          for (let i = 0; i < 100 && state === 'starting'; i += 1) {
            await looking;
            await new Promise((done) => setTimeout(done, 100));
          }
          if (state === 'ready') return next();
          const why = state === 'port_taken' ? state : 'not_running';
          const access: AiAccess = { on: false, port, why };
          const refusal: ApiErrorBody = {
            code: 'unreachable',
            message: "The program's server does not answer.",
            next: [],
            list: [],
          };
          const asked = request.url === `${API_PATH}/ai_access`;
          response.writeHead(asked ? 200 : 503, { 'content-type': 'application/json' });
          response.end(JSON.stringify(asked ? access : refusal));
        })();
      });
    },
  };
}
