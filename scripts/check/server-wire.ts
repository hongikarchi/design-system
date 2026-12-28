// What is asked of the server's address for server-answers.ts, as it goes over the wire: the address itself, the page and
// the MCP protocol in its older form (a session is opened with `initialize`) and its newer one (every request says what
// it is). A client of another make reads the status, the headers and the words; they are held between two servers as they
// are.
import http from 'node:http';
import { API_PATH, MCP_PATH } from '../../contracts/operations.ts';

export type Ask = [
  what: string,
  method: string,
  path: string,
  headers?: Record<string, string>,
  body?: string,
];
export interface Said {
  status: number;
  headers: Record<string, string>;
  body: string;
}

/** What says nothing of the answer: the connection's own, and when it was sent. */
const OF_THE_CONNECTION = new Set([
  'connection',
  'content-length',
  'date',
  'keep-alive',
  'transfer-encoding',
]);

/** How long an answer is waited for. A server that gives none, or begins its stream of events in another way, is then
    told by what it said until then; without an end the whole run would wait, and nobody would learn for what. */
const LATE = 20_000;
/** All that is read of a stream that does not end: its first event. */
const FIRST = /^(retry: \d+|event: .*\ndata: .*subscriptions\/ack.*)\n\n$/;
/** Sends a request as it is, on a connection of its own; `<port>` in a header is the server's. A stream that does not
    end is read up to its first event. */
const once = (port: number, [, method, path, headers, body]: Ask): Promise<Said> => {
  let late: NodeJS.Timeout;
  const said = new Promise<Said>((done, failed) => {
    const own = Object.entries(headers ?? {}).map(([name, value]) => [
      name,
      value.replace('<port>', String(port)),
    ]);
    const asked = http.request(
      { host: '127.0.0.1', port, path, method, agent: false, headers: Object.fromEntries(own) },
      (answer) => {
        let text = '';
        end = () => {
          const kept = Object.entries(answer.headers).filter(
            ([name]) => !OF_THE_CONNECTION.has(name),
          );
          done({
            status: answer.statusCode!,
            headers: Object.fromEntries(kept.sort().map(([name, value]) => [name, String(value)])),
            body: text + (answer.complete || FIRST.test(text) ? '' : '<no end>'),
          });
          asked.destroy();
        };
        answer.setEncoding('latin1');
        answer.on('data', (piece: string) => {
          text += piece;
          if (FIRST.test(text)) end();
        });
        answer.on('close', end);
      },
    );
    let end = (): void => {
      done({ status: 0, headers: {}, body: `no answer in ${LATE / 1000} seconds` });
      asked.destroy();
    };
    late = setTimeout(() => end(), LATE);
    asked.on('error', failed);
    asked.end(body);
  });
  return said.finally(() => clearTimeout(late));
};

/** Listens to a server's events. `next` waits until so many more were heard, and gives them. */
export async function hear(
  port: number,
): Promise<{ next(count: number): Promise<unknown[]>; stop(): void } | null> {
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(new Error('no stream of events')), LATE);
  const stream = await fetch(`http://127.0.0.1:${port}${API_PATH}/events`, { signal: stop.signal });
  clearTimeout(late);
  if (stream.status === 501) return null;
  const heard: unknown[] = [];
  let told = (): void => undefined;
  void (async () => {
    let text = '';
    for await (const piece of stream.body!.pipeThrough(new TextDecoderStream())) {
      const lines = (text + piece).split('\n');
      text = lines.pop()!;
      for (const line of lines)
        // the line that keeps the connection comes by the clock, not by what happened
        if (line && line !== ':')
          heard.push(line.startsWith('data: ') ? JSON.parse(line.slice(6)) : line);
      told();
    }
  })().catch(() => undefined); // stopped
  return {
    async next(count) {
      const late = setTimeout(() => ((count = 0), told()), 15_000);
      while (heard.length < count) await new Promise<void>((done) => (told = done));
      clearTimeout(late);
      // one more than there should be would come now
      await new Promise((done) => setTimeout(done, 1500));
      return heard.splice(0);
    },
    stop: () => stop.abort(),
  };
}

/** The same, asked again when the connection broke: a server that refuses a large body before it has read it closes the
    connection, and what it said is then sometimes lost. */
export async function say(port: number, ask: Ask): Promise<Said> {
  for (let left = 5; ; left -= 1)
    try {
      return await once(port, ask);
    } catch (error) {
      // only a server that refuses a large body may close before it has read it
      if (!left || (ask[4]?.length ?? 0) < MB)
        return { status: 0, headers: {}, body: String(error) };
    }
}

const JSON_ONLY = { 'content-type': 'application/json' };
/** A body of exactly so many bytes, as JSON. */
const sized = (bytes: number): string => `{"a":"${'x'.repeat(bytes - 8)}"}`;
const MB = 1024 * 1024;
const API: Ask[] = [
  ['an operation', 'POST', '/list_projects', JSON_ONLY, '{}'],
  ['an operation without a body', 'POST', '/list_projects', JSON_ONLY],
  ['none', 'POST', '/none', JSON_ONLY, '{}'],
  ['asked for, not posted', 'GET', '/list_projects'],
  ['no JSON', 'POST', '/list_projects', JSON_ONLY, '{'],
  ['a list', 'POST', '/list_projects', JSON_ONLY, '[]'],
  ['nothing', 'POST', '/list_projects', JSON_ONLY, 'null'],
  ['a text', 'POST', '/list_projects', JSON_ONLY, '"x"'],
  [
    'JSON with its characters named',
    'POST',
    '/list_projects',
    { 'content-type': 'application/json; charset=utf-8' },
    ' {} ',
  ],
  ['another type', 'POST', '/list_projects', { 'content-type': 'text/plain' }, '{}'],
  ['no type', 'POST', '/list_projects', {}, '{}'],
  ['1 MB', 'POST', '/list_projects', JSON_ONLY, sized(MB)],
  ['more than 1 MB', 'POST', '/list_projects', JSON_ONLY, sized(MB + 1)],
  [
    'from another page',
    'POST',
    '/list_projects',
    { ...JSON_ONLY, origin: 'https://example.com' },
    '{}',
  ],
  ['from a page of no name', 'POST', '/list_projects', { ...JSON_ONLY, origin: 'null' }, '{}'],
  ...['http://127.0.0.1:<port>', 'http://localhost:<port>', 'http://127.0.0.1:1'].map(
    (origin): Ask => [`from ${origin}`, 'POST', '/list_projects', { ...JSON_ONLY, origin }, '{}'],
  ),
  ...['example.com', 'example.com:<port>', '127.0.0.1', '127.0.0.1:1', 'localhost:<port>'].map(
    (host): Ask => [`as ${host}`, 'POST', '/list_projects', { ...JSON_ONLY, host }, '{}'],
  ),
  ...['cross-site', 'same-site', 'same-origin', 'none'].map((site): Ask => [
    `from ${site}`,
    'POST',
    '/list_projects',
    { ...JSON_ONLY, 'sec-fetch-site': site },
    '{}',
  ]),
  // right after a call, so that the seconds are 0
  ['how long it has been quiet', 'GET', '/quiet'],
  ['the access', 'GET', '/ai_access?x=1'],
  ['the access, from another site', 'GET', '/ai_access', { 'sec-fetch-site': 'cross-site' }],
  ['the events, as another', 'GET', '/events', { host: 'example.com:<port>' }],
  ['the events', 'GET', '/events'],
  ['the events, posted', 'POST', '/events', JSON_ONLY, '{}'],
].map(([what, method, path, ...rest]) => [what, method, API_PATH + path, ...rest] as Ask);

/** `asset` is a file of the page that is there. */
const page = (asset: string): Ask[] => [
  ['the page', 'GET', '/'],
  ['the page, as another', 'GET', '/', { host: 'example.com:<port>' }],
  ['a screen', 'GET', '/templates?x=1'],
  ['a built file', 'GET', asset],
  ['its head', 'HEAD', asset],
  ['a file that is not there', 'GET', '/none.js'],
  ['no address', 'GET', '/%'],
  ['above it', 'GET', '/..%5cpackage.json'],
  ['far above it', 'GET', '/%2e%2e/%2e%2e/package.json'],
  ['beside it, by its drive', 'GET', '/C:/Windows/win.ini'],
  ['posted', 'POST', '/', JSON_ONLY, '{}'],
  ...'css HTML htm ico jpg jpeg js json map mjs pdf png svg txt webmanifest webp woff woff2 gif xyz'
    .split(' ')
    .map((kind): Ask => [`a .${kind}`, 'GET', `/kinds/a.${kind}`]),
  ['a folder', 'GET', '/kinds'],
  ['a folder with a dot', 'GET', '/kinds/.'],
  ['below the API', 'GET', '/api/v2/list_projects'],
];

const MCP = { ...JSON_ONLY, accept: 'application/json, text/event-stream' };
const rpc = (method: string, params?: object, id: unknown = 1): string =>
  JSON.stringify({ jsonrpc: '2.0', ...(id !== null && { id }), method, params });
const opens = (protocolVersion: string): string =>
  rpc('initialize', { protocolVersion, capabilities: {}, clientInfo: { name: 'x', version: '0' } });
const post = (what: string, body: string, headers: Record<string, string> = MCP): Ask => [
  what,
  'POST',
  MCP_PATH,
  headers,
  body,
];
const PING = rpc('ping', {});
const older: Ask[] = [
  ...['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25', '2026-06-30', '1999-01-01'].map(
    (version) => post(`opened in ${version}`, opens(version)),
  ),
  post('opened with nothing', rpc('initialize', {})),
  post('open', rpc('notifications/initialized', undefined, null)),
  post('cancelled', rpc('notifications/cancelled', { requestId: 1 }, null)),
  post('ping', PING),
  post('ping, its id a text', rpc('ping', {}, 'a')),
  post('ping, its id null', '{"jsonrpc":"2.0","id":null,"method":"ping"}'),
  post('the tools', rpc('tools/list', {})),
  ...['none', 'resources/list', 'prompts/list', 'server/discover'].map((name) =>
    post(name, rpc(name, {})),
  ),
  post('a log level', rpc('logging/setLevel', { level: 'info' })),
  post('no such tool', rpc('tools/call', { name: 'none', arguments: {} })),
  post('a tool without a name', rpc('tools/call', {})),
  post(
    'a tool, asked wrongly',
    rpc('tools/call', { name: 'list_values', arguments: { project: 5, x: 1 } }),
  ),
  post(
    'a tool, refused',
    rpc('tools/call', { name: 'list_values', arguments: { project: 'none' } }),
  ),
  post('a tool, asked with nothing', rpc('tools/call', { name: 'list_projects' })),
  ...['2025-06-18', '1999-01-01', '2026-07-28'].map((version) =>
    post(`ping in ${version}`, PING, { ...MCP, 'mcp-protocol-version': version }),
  ),
  post('ping of a session', PING, { ...MCP, 'mcp-session-id': 'abc' }),
  ...['application/json', 'text/event-stream', '*/*'].map((accept) =>
    post(`ping, taking ${accept}`, PING, { ...MCP, accept }),
  ),
  post('ping, taking nothing said', PING, JSON_ONLY),
  post('ping as text', PING, { ...MCP, 'content-type': 'text/plain' }),
  post('no JSON', '{'),
  post('empty', ''),
  post('no request', '{}'),
  post('two at once', `[${PING},${rpc('ping', {}, 2)}]`),
  post('none at once', '[]'),
  post('a notice and a request', `[${rpc('notifications/initialized', undefined, null)},${PING}]`),
  post('an answer', '{"jsonrpc":"2.0","id":1,"result":{}}'),
  ['asked for', 'GET', MCP_PATH, { accept: 'text/event-stream' }],
  ['asked for plainly', 'GET', MCP_PATH],
  ...['DELETE', 'PUT', 'OPTIONS', 'HEAD'].map((method): Ask => [method, method, MCP_PATH, MCP]),
  post('from another page', PING, { ...MCP, origin: 'https://example.com' }),
  post('as another', PING, { ...MCP, host: 'example.com:<port>' }),
  post('from another site', PING, { ...MCP, 'sec-fetch-site': 'cross-site' }),
  post('4 MB', sized(4 * MB)),
  post('more than 4 MB', sized(4 * MB + 1)),
  ...[100, 101].map((many) => post(`${many} at once`, `[${Array(many).fill(PING).join()}]`)),
];

const VERSION = '2026-07-28';
const KEY = 'io.modelcontextprotocol/';
/** What a request of the newer form says of itself. */
const self = (over: object = {}): object => ({
  [KEY + 'protocolVersion']: VERSION,
  [KEY + 'clientCapabilities']: {},
  [KEY + 'clientInfo']: { name: 'x', version: '0' },
  ...over,
});
const of = (method: string, name?: string): Record<string, string> => ({
  ...MCP,
  'mcp-protocol-version': VERSION,
  'mcp-method': method,
  ...(name && { 'mcp-name': name }),
});
const now = (method: string, params: object = {}, id: unknown = 1, _meta = self()): string =>
  rpc(method, { ...params, _meta }, id);
const NEEDS_NOTHING = { name: 'list_projects', arguments: {} };
const newer: Ask[] = [
  post('discovered', now('server/discover'), of('server/discover')),
  post('discovered, its id a text', now('server/discover', {}, 'abc'), of('server/discover')),
  post('the tools', now('tools/list'), of('tools/list')),
  post('a tool', now('tools/call', NEEDS_NOTHING), of('tools/call', 'list_projects')),
  post(
    'a tool, its name in base64',
    now('tools/call', NEEDS_NOTHING),
    of('tools/call', `=?base64?${Buffer.from('list_projects').toString('base64')}?=`),
  ),
  post(
    'a tool, its name in no base64',
    now('tools/call', NEEDS_NOTHING),
    of('tools/call', '=?base64?!!?='),
  ),
  post('a tool, its name not in the header', now('tools/call', NEEDS_NOTHING), of('tools/call')),
  post('a tool, another in the header', now('tools/call', NEEDS_NOTHING), of('tools/call', 'x')),
  post(
    'a tool, asked wrongly',
    now('tools/call', { name: 'list_values', arguments: { project: 5 } }),
    of('tools/call', 'list_values'),
  ),
  post(
    'a tool, refused',
    now('tools/call', { name: 'list_values', arguments: { project: 'none' } }),
    of('tools/call', 'list_values'),
  ),
  post(
    'no such tool',
    now('tools/call', { name: 'none', arguments: {} }),
    of('tools/call', 'none'),
  ),
  ...['ping', 'none', 'resources/list', 'prompts/list', 'initialize'].map((name) =>
    post(name, now(name), of(name)),
  ),
  post('opened as before', opens(VERSION), of('initialize')),
  post(
    'listening',
    now('subscriptions/listen', { notifications: { toolsListChanged: true } }),
    of('subscriptions/listen'),
  ),
  post('listening to nothing', now('subscriptions/listen'), of('subscriptions/listen')),
  post('no headers of its own', now('tools/list'), MCP),
  post('no header of its method', now('tools/list'), { ...MCP, 'mcp-protocol-version': VERSION }),
  post('another method in the header', now('tools/list'), of('ping')),
  post('another version in the header', now('tools/list'), {
    ...of('tools/list'),
    'mcp-protocol-version': '2025-11-25',
  }),
  post('says nothing of itself', rpc('tools/list', {}), of('tools/list')),
  post('has nothing to say', rpc('tools/list'), of('tools/list')),
  post('says an empty thing', rpc('tools/list', { _meta: {} }), of('tools/list')),
  post(
    'says its version only',
    rpc('tools/list', { _meta: { [KEY + 'protocolVersion']: VERSION } }),
    of('tools/list'),
  ),
  ...(
    [
      ['a number for a version', { protocolVersion: 5 }],
      ['a text for what it can', { clientCapabilities: 'x' }],
      ['a number for its name', { clientInfo: { name: 1 } }],
      ['a list for what it is', { clientInfo: [] }],
    ] as const
  ).map(([what, over]) => {
    const [[key, value]] = Object.entries(over) as [[string, unknown]];
    return post(what, now('tools/list', {}, 1, self({ [KEY + key]: value })), of('tools/list'));
  }),
  ...['2027-01-01', '2025-11-25'].map((version) =>
    post(`in ${version}`, now('tools/list', {}, 1, self({ [KEY + 'protocolVersion']: version })), {
      ...of('tools/list'),
      'mcp-protocol-version': version,
    }),
  ),
  post(
    'a notice',
    now('notifications/cancelled', { requestId: 1 }, null),
    of('notifications/cancelled'),
  ),
  post(
    'a notice, another in the header',
    now('notifications/cancelled', { requestId: 1 }, null),
    of('x'),
  ),
  post('several at once', `[${now('tools/list')}]`, of('tools/list')),
  post(
    'with a token for its progress',
    now('tools/list', {}, 1, self({ progressToken: 7 })),
    of('tools/list'),
  ),
  post('taking JSON only', now('server/discover'), {
    ...of('server/discover'),
    accept: 'application/json',
  }),
];

export const wire = { address: API, page, older, newer };

/** Three requests on one connection, as a browser sends them: what came of each, and whether it was the same one. The
    second is refused before its body has come. */
export async function onOneConnection(port: number): Promise<string[]> {
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  const said: string[] = [];
  for (const body of ['', '{}', ''])
    said.push(
      await new Promise((done) => {
        const asked = http.request(
          {
            ...{ host: '127.0.0.1', port, path: '/', agent, signal: AbortSignal.timeout(LATE) },
            ...(body && { method: 'POST', headers: { 'content-length': body.length } }),
          },
          (answer) => {
            asked.end(body);
            const same = asked.reusedSocket ? 'on the same' : 'on a new one';
            answer
              .resume()
              .on('close', () => done(`${answer.statusCode} ${answer.complete} ${same}`));
          },
        );
        asked.on('error', (error) => done(String(error)));
        if (body) asked.flushHeaders();
        else asked.end();
      }),
    );
  agent.destroy();
  return said;
}
