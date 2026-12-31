// Builds the program's server (server/) and starts it together with Vite's development server, so that
// `npm run dev` and open-catalog.cmd bring up the whole program (docs/adr/ADR-009-the-server-part.md). Not in Vite's
// other modes: `sample` shows the screens on sample content, without a server. DESIGN_SYSTEM_SERVER names an
// executable that is started instead, without building one.
//
// The port is the program's one fixed port (ADR-004), or DESIGN_SYSTEM_PORT. What holds it is told apart:
//   this checkout's own server, started by another window: it is shared, and started here when that window closes
//   anything else: the screen is told (`port_taken`), and the server starts as soon as the port is free
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import net, { type AddressInfo } from 'node:net';
import path from 'node:path';
import type { Plugin } from 'vite';
import { API_PATH, PORT, type AiAccess, type ApiErrorBody } from '../contracts/operations.ts';
import { BUILD, BUILT, ENV, FOLDER, KEPT, MISSING } from './program/rust-server.ts';

const port = Number(process.env.DESIGN_SYSTEM_PORT) || PORT;
export const serverUrl = `http://127.0.0.1:${port}`;
const NAMED = process.env.DESIGN_SYSTEM_SERVER;
const SERVER = path.resolve(NAMED || BUILT);
/** What the server of this checkout says of itself: the start of the SHA-256 of where it lies (server/src/checkout.rs). */
const CHECKOUT = createHash('sha256').update(SERVER.toLowerCase()).digest('hex').slice(0, 16);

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
    return answer.headers.get('x-design-system-checkout') === CHECKOUT ? 'us' : 'another';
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
      let built = !!NAMED || KEPT;
      const { logger } = vite.config;
      const say = (line: string): void => {
        if (line !== said) logger.warn(line);
        said = line;
      };

      const start = (): void => {
        // its input stays open as long as this process lives: the server ends with it, however it ends
        const started = spawn(SERVER, ['--with-parent'], {
          // its preset is this checkout; a packed one has its own beside it
          env: {
            ...process.env,
            DESIGN_SYSTEM_PRESET: process.env.DESIGN_SYSTEM_PRESET ?? path.resolve(FOLDER, '..'),
            // this page is the one that may show the pages of a comparison
            DESIGN_SYSTEM_SCREENS_PORT: String((vite.httpServer?.address() as AddressInfo).port),
          },
          stdio: ['pipe', 'inherit', 'inherit'],
          windowsHide: true,
        });
        child = started;
        const gone = (): void => {
          if (child === started) child = null;
        };
        started.on('exit', gone).on('error', gone);
      };
      /** Once, and a build that fails is not tried again: `child` stays. */
      const build = (): void => {
        child = spawn('cargo', BUILD, {
          cwd: FOLDER,
          env: ENV,
          stdio: 'inherit',
          windowsHide: true,
        });
        const failed = (why: string): void => {
          state = 'not_running';
          say(`The program's server is off. ${why}, or name a server in DESIGN_SYSTEM_SERVER.`);
        };
        child.on('error', () => failed(MISSING));
        child.on('exit', (code) => {
          if (code !== 0) return failed('It could not be built: mend what Cargo says above');
          built = true;
          child = null;
        });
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
          if (built) start();
          else build();
        }
      };
      let looking = Promise.resolve();
      let timer: NodeJS.Timeout | undefined;
      // the server is told the port of this page, which Vite has once it listens
      vite.httpServer?.once('listening', () => {
        looking = look();
        timer = setInterval(() => {
          looking = look();
        }, 1000);
      });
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
