import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { request, type IncomingHttpHeaders } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, onTestFinished, test } from 'vitest';
import { API_PATH, MCP_PATH } from '../../contracts/operations.ts';
import { linked, ROOT, tempFolder, WEB, write } from './fixture.ts';
import { SERVER, startServer } from './running-server.ts';

async function setUp() {
  const { id, start } = linked(WEB);
  return { ...(await start()), id };
}

/** A request as a browser or a program sends it: fetch does not let a test set these headers. */
const post = (
  port: number,
  path: string,
  headers: Record<string, string> = {},
  body = '{}',
): Promise<{ status: number; body: string }> =>
  new Promise((done, failed) => {
    const asked = request(
      {
        host: '127.0.0.1',
        port,
        path,
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
      },
      (answer) => {
        let text = '';
        answer.on('data', (chunk) => (text += chunk));
        answer.on('end', () => done({ status: answer.statusCode!, body: text }));
      },
    );
    asked.on('error', failed);
    asked.end(body);
  });

test('an operation is a POST of its name', async () => {
  const { port, id } = await setUp();
  const listed = await post(port, `${API_PATH}/list_projects`);
  expect(JSON.parse(listed.body)).toMatchObject([
    { id, layout: 'web', branch: 'main', missing: false, design_system: true },
  ]);
  const values = await post(port, `${API_PATH}/list_values`, {}, JSON.stringify({ project: id }));
  expect(JSON.parse(values.body)).toHaveLength(8);
  const unknown = await post(port, `${API_PATH}/list_parts`, {}, '{"project":"none"}');
  expect(unknown.status).toBe(404);
  expect(JSON.parse(unknown.body)).toMatchObject({
    code: 'project_not_found',
    next: ['list_projects'],
  });
});

test.each([API_PATH + '/list_projects', MCP_PATH])(
  '%s answers no other page, no other name, and nothing but JSON',
  async (path) => {
    const { port } = await setUp();
    const status = async (headers: Record<string, string>) =>
      (await post(port, path, headers)).status;
    expect(await status({ origin: 'https://example.com' })).toBe(403);
    expect(await status({ origin: 'http://localhost:5173' })).toBe(403);
    expect(await status({ origin: 'null' })).toBe(403);
    expect(await status({ host: `example.com:${port}` })).toBe(403);
    expect(await status({ 'sec-fetch-site': 'cross-site' })).toBe(403);
    expect(await status({ 'content-type': 'text/plain' })).toBeGreaterThanOrEqual(400);
    expect(await status({ origin: `http://127.0.0.1:${port}` })).not.toBe(403);
  },
);

test('an agent finds a tool per operation, marked as it reads or writes, and calls it', async () => {
  const { url, id } = await setUp();
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(url + MCP_PATH)));
  onTestFinished(() => client.close());
  const { tools } = await client.listTools();
  const file = path.join(ROOT, 'contracts/tools.json');
  expect(tools).toEqual(JSON.parse(fs.readFileSync(file, 'utf8')));
  // what asks for a preview first writes, and nothing that reads does
  for (const { name, inputSchema, annotations } of tools)
    if (inputSchema.properties?.dry_run) expect(annotations?.readOnlyHint, name).toBe(false);
  expect(tools.filter((tool) => tool.annotations?.readOnlyHint).map((tool) => tool.name)).toEqual(
    tools.map((tool) => tool.name).filter((name) => /^(list|get)_/.test(name)),
  );
  const answer = await client.callTool({ name: 'list_parts', arguments: { project: id } });
  expect(JSON.stringify(answer.content)).toContain('src/components/button');
  const refused = await client.callTool({ name: 'list_parts', arguments: { project: 'none' } });
  expect(refused.isError).toBe(true);
  expect(JSON.stringify(refused.content)).toContain('project_not_found');
});

test("agents' first calls are answered, two at the same time and right after the start", async () => {
  const { port, id } = await setUp();
  const call = (name: string) => {
    const params = { name, arguments: name === 'list_projects' ? {} : { project: id } };
    const accept = { accept: 'application/json, text/event-stream' };
    const body = { jsonrpc: '2.0', id: 1, method: 'tools/call', params };
    return post(port, MCP_PATH, accept, JSON.stringify(body));
  };
  const [projects, parts] = await Promise.all([call('list_projects'), call('list_parts')]);
  expect(projects).toMatchObject({ status: 200, body: expect.stringContaining(id) });
  expect(parts).toMatchObject({ status: 200, body: expect.stringContaining('components/button') });
});

/** A program that has a port already. */
const taken = (): Promise<number> =>
  new Promise((done) => {
    const other = createServer().listen(0, '127.0.0.1', () => {
      onTestFinished(() => void other.close());
      done((other.address() as AddressInfo).port);
    });
  });

test('a taken port is told, not shared', async () => {
  const port = await taken();
  const env = { DESIGN_SYSTEM_PORT: String(port), DESIGN_SYSTEM_DATA: tempFolder() };
  const second = spawn(SERVER, {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let said = '';
  second.stdout.on('data', () => (said += 'started'));
  second.stderr.on('data', (text) => (said += text));
  expect(await new Promise((done) => second.once('close', done))).toBe(1);
  expect(said).toContain(`Port ${port} is taken`);
  expect(said).not.toContain('started');
});

test('the screen hears of previews and writes as they happen', async () => {
  const { url, id } = await setUp();
  const heard = new AbortController();
  onTestFinished(() => heard.abort());
  const stream = await fetch(url + API_PATH + '/events', { signal: heard.signal });
  expect(stream.headers.get('content-type')).toContain('text/event-stream');
  const reader = stream.body!.pipeThrough(new TextDecoderStream()).getReader();
  const change = async (input: object) => {
    const answer = await fetch(`${url}${API_PATH}/update_value`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        project: id,
        changes: [{ name: '--space-8', value: '9px' }],
        ...input,
      }),
    });
    return { status: answer.status, body: (await answer.json()) as { preview: string } };
  };
  expect(await change({})).toMatchObject({ status: 409, body: { code: 'preview_required' } });
  const { body } = await change({ dry_run: true });
  expect(await change({ preview: body.preview })).toMatchObject({ status: 200 });
  let text = '';
  while (!text.includes('"kind":"written"')) text += (await reader.read()).value;
  expect(text).toContain('"kind":"previewed"');
  expect(text).toContain('"subject":"--space-8"');
});

test('a file of a compared page is found as the page asks for it, also with a % it did not escape', async () => {
  const css = '.sale { color: #d0664a }\n';
  const files = { 'a.css': css, '100%.txt': 'one', 'img/할인 1+1 100% a.txt': 'two' };
  const { id, start, commit } = linked(files);
  const values = [{ kind: 'color', value: '#d0664a', name: '--color-clay', group: 'color' }];
  const { preview } = await commit('create_values_from_code', { values });
  const pages = await (await start()).pages();
  // fetch leaves such a % as it stands, as a browser does with the address of a picture
  const get = async (path: string) => {
    const answer = await fetch(`${pages}/${path}`);
    return { status: answer.status, text: await answer.text() };
  };
  const at = `${id}/${preview}`;
  expect(await get(`${at}/before/a.css`)).toEqual({ status: 200, text: css });
  for (const name of ['100%.txt', '100%25.txt'])
    expect(await get(`${at}/now/${name}`)).toEqual({ status: 200, text: 'one' });
  for (const name of ['할인 1+1 100% a.txt', encodeURIComponent('할인 1+1 100% a.txt')])
    expect(await get(`${at}/before/img/${name}`)).toEqual({ status: 200, text: 'two' });
  // what is not there is refused as any other file or project, and the server goes on
  const none = await get(`${at}/now/%`);
  expect(none).toMatchObject({ status: 400, text: expect.stringContaining('invalid_input') });
  expect(await get('%/%/now/a')).toMatchObject({ status: 404 });
});

/** A site of one page, with a value just taken from its code; `ask` asks for a path of its pages as a browser does. */
async function comparedSite(files: Record<string, string> = {}) {
  const site = linked({
    'index.html': '<!doctype html>\n<head><style>p { color: #d0664a }</style></head>\n<p>쪽</p>\n',
    'a.css': '@font-face { font-family: a; src: url(a.woff2) }\np { color: #d0664a }\n',
    'a.woff2': 'font',
    'a.mjs': 'export const a = 1;\n',
    ...files,
  });
  const values = [{ kind: 'color', value: '#d0664a', name: '--color-clay', group: 'color' }];
  const { preview } = await site.commit('create_values_from_code', { values });
  const server = await site.start();
  const { port, pathname: key, origin } = new URL(await server.pages());
  const ask = (path: string, headers: Record<string, string> = {}, method = 'GET') =>
    new Promise<{ status: number; text: string; headers: IncomingHttpHeaders }>((done, failed) => {
      const asked = request({ host: '127.0.0.1', port, path, method, headers }, (got) => {
        let text = '';
        got.on('data', (chunk) => (text += chunk));
        got.on('end', () => done({ status: got.statusCode!, text, headers: got.headers }));
      });
      asked.on('error', failed).end();
    });
  return { ...site, server, port, origin, ask, key, now: `${key}/${site.id}/${preview}/now` };
}
/** What a browser says of a page it opens in a frame of the program's page, and of what that page loads. */
const FRAMED = {
  'sec-fetch-site': 'same-site',
  'sec-fetch-dest': 'iframe',
  'sec-fetch-mode': 'navigate',
};
const LOADED = { 'sec-fetch-site': 'same-origin' };

test('compared pages are served from an address of their own, with what they load', async () => {
  const { ask, now, server, port, origin, key } = await comparedSite();
  const page = await ask(`${now}/index.html`, FRAMED);
  expect(page).toMatchObject({
    status: 200,
    text: expect.stringMatching(/^<!doctype html><script>/),
  });
  expect(page.headers['content-type']).toBe('text/html; charset=utf-8');
  const screens = `http://127.0.0.1:${server.port} http://localhost:${server.port}`;
  expect(page.headers['content-security-policy']).toBe(`frame-ancestors 'self' ${screens}`);
  for (const [file, kind] of [
    ['a.css', 'text/css; charset=utf-8'],
    ['a.woff2', 'font/woff2'],
    ['a.mjs', 'text/javascript; charset=utf-8'],
  ] as const) {
    const { status, headers } = await ask(`${now}/${file}`, LOADED);
    expect({ file, status, kind: headers['content-type'] }).toEqual({ file, status: 200, kind });
    expect(Object.keys(headers).filter((name) => name.startsWith('access-control'))).toEqual([]);
  }
  expect(await ask(`${now}/a.css`, LOADED, 'HEAD')).toMatchObject({ status: 200, text: '' });
  expect((await ask(`${now}/a.css`, LOADED, 'POST')).status).toBe(405);

  // it is there for nothing else
  const tools = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts/tools.json'), 'utf8'));
  const names = (tools as { name: string }[]).map(({ name }) => name);
  const routes = ['ai_access', 'quiet', 'events', 'page_address', ...names];
  for (const at of ['/', MCP_PATH, ...routes.map((name) => `${API_PATH}/${name}`)])
    for (const [path, method] of [
      [at, 'GET'],
      [at, 'POST'],
      [key + at, 'GET'],
    ] as const)
      expect({ path, status: (await ask(path, LOADED, method)).status }).toEqual({
        path,
        status: 404,
      });

  // nor for anybody else
  const status = async (headers: Record<string, string>, path = `${now}/a.css`) =>
    (await ask(path, headers)).status;
  expect(await status({ host: `localhost:${port}`, origin: `http://localhost:${port}` })).toBe(200);
  expect(await status({ host: 'example.com' })).toBe(403);
  expect(await status({ host: `127.0.0.1:${server.port}` })).toBe(403);
  expect(await status({ origin: server.url })).toBe(403);
  expect(await status({ origin: 'null' })).toBe(403);
  expect(await status({ 'sec-fetch-site': 'cross-site' })).toBe(403);
  expect(await status({ ...FRAMED, 'sec-fetch-site': 'cross-site' })).toBe(403);
  expect(await status({ 'sec-fetch-site': 'same-site' })).toBe(403);
  expect(await status({ ...FRAMED, 'sec-fetch-dest': 'image' })).toBe(403);
  expect(await status(LOADED, now.replace(key, '') + '/a.css')).toBe(404);
  expect(await status(LOADED, now.replace(key, '/none') + '/a.css')).toBe(404);

  // and the program's own address has none of them, and no answer for them
  expect((await fetch(`${server.url}${API_PATH}/pages${now.replace(key, '')}/a.css`)).status).toBe(
    404,
  );
  const others: Record<string, string>[] = [{ origin }, { 'sec-fetch-site': 'same-site' }, FRAMED];
  for (const headers of others)
    for (const path of [`${API_PATH}/list_projects`, MCP_PATH, '/'])
      expect((await post(server.port, path, headers)).status).toBe(403);
});

test('a page that is not there says so to the program, anything else as a refusal', async () => {
  const { ask, now } = await comparedSite();
  const page = await ask(`${now}/none.html`, FRAMED);
  expect(page).toMatchObject({
    status: 400,
    text: expect.stringMatching(/^<script>.*, false\);/s),
  });
  const other = await ask(`${now}/none.css`, LOADED);
  expect(JSON.parse(other.text)).toMatchObject({ message: 'No such file of the project.' });
});

test('of a compared page only what really lies in the project is served', async () => {
  const site = linked({
    'a.css': 'p { color: #d0664a }\n',
    'in/a.txt': 'in',
    'to/a.txt': 'x',
    'out/a.txt': 'x',
  });
  const away = tempFolder();
  write(away, { 'a.txt': 'out' });
  const values = [{ kind: 'color', value: '#d0664a', name: '--color-clay', group: 'color' }];
  const { preview } = await site.commit('create_values_from_code', { values });
  // git still names the files as they were committed; a folder that is a link needs no right of its own on Windows
  for (const [at, to] of [
    ['to', path.join(site.root, 'in')],
    ['out', away],
  ] as const) {
    fs.rmSync(path.join(site.root, at), { recursive: true });
    fs.symlinkSync(to, path.join(site.root, at), 'junction');
  }
  const pages = await (await site.start()).pages();
  const get = async (file: string) => {
    const answer = await fetch(`${pages}/${site.id}/${preview}/now/${file}`);
    return { status: answer.status, text: await answer.text() };
  };
  expect(await get('to/a.txt')).toEqual({ status: 200, text: 'in' });
  expect(await get('out/a.txt')).toEqual(await get('none.txt'));
  expect((await get('none.txt')).text).toContain('No such file of the project.');
});

test('the page is served beside the API, and nothing outside its folder', async () => {
  const page = tempFolder();
  write(page, { 'site/index.html': '<p>page</p>', 'site/assets/a.js': '1', 'secret.txt': 'no' });
  const folder = page + '/site';
  const server = await startServer({
    DESIGN_SYSTEM_DATA: tempFolder(),
    DESIGN_SYSTEM_PAGE: folder,
  });
  const get = async (path: string) => {
    const answer = await new Promise<{ status: number; text: string; policy?: string }>((done) => {
      request({ host: '127.0.0.1', port: server.port, path }, (got) => {
        let text = '';
        got.on('data', (chunk) => (text += chunk));
        const policy = got.headers['content-security-policy'] as string | undefined;
        got.on('end', () => done({ status: got.statusCode!, text, policy }));
      }).end();
    });
    return answer;
  };
  expect(await get('/')).toMatchObject({ status: 200, text: '<p>page</p>' });
  expect((await get('/')).policy).toContain("default-src 'self'");
  const { origin } = new URL(await server.pages());
  expect((await get('/')).policy).toMatch(new RegExp(`; frame-src ${origin}$`));
  expect(await get('/templates?x=1')).toMatchObject({ status: 200, text: '<p>page</p>' });
  expect(await get('/assets/a.js')).toMatchObject({ status: 200, text: '1' });
  for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%5csecret.txt', '/none.js', '/%'])
    expect((await get(path)).status).toBeGreaterThanOrEqual(400);
  expect(await get('/api/v1/ai_access')).toMatchObject({ status: 200 });
});

test('it says how long no call has run, and how many writes can be undone', async () => {
  const { id, start, commit } = linked({ 'a.css': '.sale { color: #d0664a }\n' });
  const { url, port, pages } = await start();
  const quiet = async () =>
    (await (await fetch(`${url}${API_PATH}/quiet`)).json()) as { seconds: number; undo: number };
  // a page that listens and an agent that is connected are no work
  const heard = new AbortController();
  onTestFinished(() => heard.abort());
  await fetch(url + API_PATH + '/events', { signal: heard.signal });
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(url + MCP_PATH)));
  onTestFinished(() => client.close());
  const pause = async () => {
    await wait(1_100);
    await client.listTools();
    const { seconds, undo } = await quiet();
    expect(seconds).toBeGreaterThanOrEqual(1);
    expect(undo).toBe(0);
  };
  await pause();
  // a call from either side is, also one that is refused, and so is a file of a compared page
  await client.callTool({ name: 'list_projects', arguments: {} });
  expect(await quiet()).toEqual({ seconds: 0, undo: 0 });
  await pause();
  await post(port, `${API_PATH}/list_parts`, {}, '{}');
  expect(await quiet()).toEqual({ seconds: 0, undo: 0 });
  await pause();
  await fetch(`${await pages()}/${id}/none/now/a.css`);
  expect(await quiet()).toEqual({ seconds: 0, undo: 0 });
  const values = [{ kind: 'color', value: '#d0664a', name: '--color-clay', group: 'color' }];
  await commit('create_values_from_code', { values });
  expect(await quiet()).toMatchObject({ undo: 1 });
});

// that the end waits for a call that runs, and answers what still comes in, is held to the moment in
// server/src/http.rs
test('calls that have come in are answered when the server ends, and a stream does not hold the end', async () => {
  const { id, start } = linked(WEB);
  const server = await start();
  await fetch(server.url + API_PATH + '/events');
  const body = JSON.stringify({
    ...{ jsonrpc: '2.0', id: 1, method: 'tools/call' },
    params: { name: 'list_code_values', arguments: { project: id } },
  });
  const calls = [
    post(server.port, MCP_PATH, { accept: 'application/json, text/event-stream' }, body),
    post(server.port, `${API_PATH}/list_code_values`, {}, JSON.stringify({ project: id })),
  ];
  // connected after them, so the server has all three
  await fetch(`${server.url}${API_PATH}/quiet`, { headers: { connection: 'close' } });
  const from = Date.now();
  expect(await server.end()).toBe(0);
  expect(Date.now() - from).toBeLessThan(8_000);
  for (const answer of await Promise.all(calls)) {
    expect(answer.status).toBe(200);
    expect(answer.body).toContain('values');
  }
  await expect(post(server.port, `${API_PATH}/list_projects`)).rejects.toThrow('ECONNREFUSED');
});

test('with the port taken the screen alone is served, and says why', async () => {
  const page = tempFolder();
  write(page, { 'index.html': '<p>page</p>' });
  const port = await taken();
  const server = await startServer({
    DESIGN_SYSTEM_DATA: tempFolder(),
    DESIGN_SYSTEM_PAGE: page,
    DESIGN_SYSTEM_PORT: String(port),
  });
  expect(server.port).not.toBe(port);
  const access = await fetch(server.url + API_PATH + '/ai_access');
  expect(await access.json()).toEqual({ on: false, port, why: 'port_taken' });
  expect((await post(server.port, API_PATH + '/list_projects')).status).toBe(503);
  expect((await fetch(server.url + API_PATH + '/quiet')).status).toBe(503);
  expect(await (await fetch(server.url + '/')).text()).toBe('<p>page</p>');
});
