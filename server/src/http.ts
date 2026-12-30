import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import querystring from 'node:querystring';
import type { NodeMcpRequestHandler } from '@modelcontextprotocol/node';
import { API_PATH, MCP_PATH, type AiAccess, type ErrorCode } from '../../contracts/operations.ts';
import { CHECKOUT, CHECKOUT_HEADER } from './checkout.ts';
import { errorBody, refuse } from './errors.ts';
import { operations } from './operations/index.ts';
import { sendPage } from './page.ts';
import { runOperation } from './operations/registry.ts';
import type { Program } from './program.ts';
import { readBytes } from './project/files.ts';
import { projectFiles } from './project/git.ts';
import { openProject } from './project/project-list.ts';

/* The program's address (ADR-004): the API for the screen and the MCP server for agents, on 127.0.0.1 only. There is no
   sign-in, so what keeps other web pages out is here: the Host and Origin checks, and JSON bodies only. */

const STATUS: Partial<Record<ErrorCode, number>> = {
  project_not_found: 404,
  value_not_found: 404,
  part_not_found: 404,
  preset_not_found: 404,
  look_not_found: 404,
  invalid_input: 400,
  invalid_value: 400,
  outside_project: 403,
  write_failed: 500,
  failed: 500,
};
const LARGEST_BODY = 1024 * 1024;
/** How long the end waits for calls that still run. A write is waited for longer: the window ends no server itself. */
const LONGEST_END = 10_000;

const byName = new Map(operations.map((operation) => [operation.name as string, operation]));

/** Whether a request may come from here: this server's own name (a page elsewhere may point its own name at
    127.0.0.1), and no page but this server's own. A program that is not a browser sends no Origin. */
export function isOwn(request: IncomingMessage, port: number): boolean {
  const { host, origin } = request.headers;
  const site = request.headers['sec-fetch-site'];
  return (
    [`127.0.0.1:${port}`, `localhost:${port}`].includes(host ?? '') &&
    (origin === undefined || origin === `http://${host}`) &&
    (site === undefined || site === 'same-origin' || site === 'none')
  );
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  // a page elsewhere can send a plain form here without asking; JSON it cannot
  if (!/^application\/json\b/i.test(request.headers['content-type'] ?? ''))
    throw refuse('invalid_input', 'The input is sent as application/json.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > LARGEST_BODY) throw refuse('invalid_input', 'The input is larger than 1 MB.');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  try {
    return text.trim() ? (JSON.parse(text) as unknown) : {};
  } catch {
    throw refuse('invalid_input', 'The input is not valid JSON.');
  }
}

const send = (response: ServerResponse, status: number, body: unknown): void => {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(body ?? null));
};

async function answerApi(
  program: Program,
  request: IncomingMessage,
  response: ServerResponse,
  at: string,
) {
  const { port } = request.socket.address() as AddressInfo;
  if (request.method === 'GET' && at === '/ai_access') {
    response.setHeader(CHECKOUT_HEADER, CHECKOUT);
    return send(response, 200, { on: true, port });
  }
  // what the program's window asks before it ends the program by itself for a newer version
  if (request.method === 'GET' && at === '/quiet')
    return send(response, 200, { seconds: program.work.quiet(), undo: program.writes.undoable });
  if (request.method === 'GET' && at === '/events') return sendEvents(program, response);
  if (request.method === 'GET' && at.startsWith('/pages/'))
    return program.work.during(() => sendProjectFile(program, at, response));
  const operation = byName.get(at.slice(1));
  if (!operation)
    return send(response, 404, errorBody(refuse('invalid_input', 'No such operation.')));
  if (request.method !== 'POST')
    return send(
      response,
      405,
      errorBody(refuse('invalid_input', 'An operation is called with POST.')),
    );
  try {
    const input = await readBody(request);
    send(response, 200, await runOperation(operation, { program, source: 'screen' }, input));
  } catch (error) {
    const body = errorBody(error);
    send(response, STATUS[body.code] ?? 409, body);
  }
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

/** A project's file as it is now, or as it was before a write of create_values_from_code, for 화면 비교
    (docs/SPEC.md, "API and MCP tools"): only files git tracks under the project's root, and those the write made. */
async function sendProjectFile(program: Program, at: string, response: ServerResponse) {
  // a project's page may name `100%.png` as it is: a browser sends such a % unescaped, and decodeURIComponent throws at it
  const parts = at.split('/').map((part) => querystring.unescape(part));
  const [, , id = '', write = '', when = '', ...rest] = parts;
  const file = rest.join('/');
  try {
    const project = await openProject(program.projects, id);
    const { root } = project;
    // a file the write made is not tracked yet
    const before = program.writes.before(id, write, file);
    if (
      !['before', 'now'].includes(when) ||
      (before === undefined && !(await projectFiles(root, { tracked: true })).includes(file))
    )
      throw refuse('invalid_input', 'No such file of the project.');
    const bytes = when === 'before' && before !== undefined ? before : readBytes(root, file);
    if (!bytes) throw refuse('invalid_input', 'No such file of the project.');
    response.writeHead(200, {
      'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });
    response.end(bytes);
  } catch (error) {
    const body = errorBody(error);
    send(response, STATUS[body.code] ?? 404, body);
  }
}

/** The event stream: each event as one `data:` line of JSON, and a line now and then that keeps the connection. */
function sendEvents(program: Program, response: ServerResponse): void {
  response.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.write('retry: 1000\n\n');
  const stop = program.listen((event) => response.write(`data: ${JSON.stringify(event)}\n\n`));
  const alive = setInterval(() => response.write(':\n\n'), 25_000);
  response.on('close', () => {
    clearInterval(alive);
    stop();
  });
}

export interface Running {
  url: string;
  port: number;
  /** Takes nothing new, finishes the calls and the writes that have begun, and closes what is still open. */
  close(): Promise<void>;
}

/** Starts the server; rejects with `EADDRINUSE` when another program has the port. Port 0 takes a free one. `page` is
    the folder of the program's built page, when this server serves it. */
export function startServer(
  program: Program,
  port: number,
  page: string | null = null,
): Promise<Running> {
  // loaded at an agent's first call: a person who only uses the screens never needs what the tools stand on
  let mcp: Promise<NodeMcpRequestHandler> | undefined;
  const answerAgent = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    mcp ??= program.work.during(async () => (await import('./mcp.ts')).mcpHandler(program));
    let answer: NodeMcpRequestHandler;
    try {
      answer = await mcp;
    } catch (error) {
      mcp = undefined; // the next call loads it anew
      return send(response, 500, errorBody(error));
    }
    await answer(request, response);
  };
  const answer: Answer = (at, request, response) => {
    if (at === MCP_PATH) return void answerAgent(request, response);
    if (at.startsWith(API_PATH + '/'))
      return void answerApi(program, request, response, at.slice(API_PATH.length));
    if (page) return sendPage(page, request, response);
    send(response, 404, errorBody(refuse('invalid_input', 'Nothing is served here.')));
  };
  // nobody may ask for anything for hours
  setInterval(() => program.writes.dropExpired(), 60_000).unref();
  return listen(port, answer, async () => {
    await program.work.settled(LONGEST_END);
    // a write that has begun is finished, however long: it changes all its files or none
    await program.writes.settled();
  });
}

/** Serves the page alone, at a free port, when another program has the program's own: it says that AI access is off and
    why. Nothing can be read or written until that port is free and the program is started again. */
export const startScreenOnly = (page: string, taken: number): Promise<Running> =>
  listen(0, (at, request, response) => {
    if (!at.startsWith(API_PATH + '/')) return sendPage(page, request, response);
    if (at === API_PATH + '/ai_access') {
      const access: AiAccess = { on: false, port: taken, why: 'port_taken' };
      return send(response, 200, access);
    }
    send(response, 503, errorBody(refuse('unreachable', 'The program has no port to answer at.')));
  });

type Answer = (at: string, request: IncomingMessage, response: ServerResponse) => void;

/** Listens on 127.0.0.1 and answers what comes from this server's own page or from no page. The end waits for `finish`
    before it closes the connections that are still open. */
function listen(port: number, answer: Answer, finish?: () => Promise<void>): Promise<Running> {
  let own = 0; // kept: a server that is ending has no address any more, and still answers on open connections
  const server: Server = createServer((request, response) => {
    if (!isOwn(request, own))
      return send(response, 403, errorBody(refuse('invalid_input', 'Not from this address.')));
    answer((request.url ?? '/').replace(/[?#].*$/, ''), request, response);
  });
  return new Promise((done, failed) => {
    server.once('error', failed);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', failed);
      own = (server.address() as AddressInfo).port;
      done({
        url: `http://127.0.0.1:${own}`,
        port: own,
        close: async () => {
          const closed = new Promise<void>((done) => server.close(() => done()));
          await finish?.();
          server.closeAllConnections();
          await closed;
        },
      });
    });
  });
}
