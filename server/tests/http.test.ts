import { once } from 'node:events';
import { request } from 'node:http';
import { connect } from 'node:net';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, onTestFinished, test, vi } from 'vitest';
import { API_PATH, MCP_PATH, UNDO_FOR } from '../../contracts/operations.ts';
import { startScreenOnly, startServer } from '../src/http.ts';
import { operations } from '../src/operations/index.ts';
import { linked, makeProgram, makeProject, tempFolder, WEB, write } from './fixture.ts';

async function setUp() {
  const { program } = makeProgram();
  const { id } = program.projects.add('Site', makeProject(WEB));
  const server = await startServer(program, 0);
  onTestFinished(() => server.close());
  return { ...server, id };
}

/** A request as a browser or a program sends it: fetch does not let a test set these headers. */
const ask = (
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
  const listed = await ask(port, `${API_PATH}/list_projects`);
  expect(JSON.parse(listed.body)).toMatchObject([
    { id, layout: 'web', branch: 'main', missing: false, design_system: true },
  ]);
  const values = await ask(port, `${API_PATH}/list_values`, {}, JSON.stringify({ project: id }));
  expect(JSON.parse(values.body)).toHaveLength(8);
  const unknown = await ask(port, `${API_PATH}/list_parts`, {}, '{"project":"none"}');
  expect(unknown.status).toBe(404);
  expect(JSON.parse(unknown.body)).toMatchObject({
    code: 'project_not_found',
    next: ['list_projects'],
  });
});

test('what the MCP tools stand on is loaded anew when loading it failed', async () => {
  const { port } = await setUp();
  const headers = { accept: 'application/json, text/event-stream' };
  const list = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  onTestFinished(() => void vi.doUnmock('../src/mcp.ts'));
  vi.doMock('../src/mcp.ts', () => {
    throw new Error('not read');
  });
  const failed = await ask(port, MCP_PATH, headers, list);
  expect(failed.status).toBe(500);
  expect(JSON.parse(failed.body)).toMatchObject({ code: 'failed' });
  vi.doUnmock('../src/mcp.ts');
  const answered = await ask(port, MCP_PATH, headers, list);
  expect(answered.status).toBe(200);
  expect(answered.body).toContain('list_projects');
});

test.each([API_PATH + '/list_projects', MCP_PATH])(
  '%s answers no other page, no other name, and nothing but JSON',
  async (path) => {
    const { port } = await setUp();
    const status = async (headers: Record<string, string>) =>
      (await ask(port, path, headers)).status;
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
  expect(tools.map((tool) => [tool.name, tool.annotations?.readOnlyHint])).toEqual(
    operations.map((operation) => [operation.name, operation.readOnly]),
  );
  expect(tools.find((tool) => tool.name === 'list_values')!.inputSchema).toMatchObject({
    required: ['project'],
  });
  const answer = await client.callTool({ name: 'list_parts', arguments: { project: id } });
  expect(JSON.stringify(answer.content)).toContain('src/components/button');
  const refused = await client.callTool({ name: 'list_parts', arguments: { project: 'none' } });
  expect(refused.isError).toBe(true);
  expect(JSON.stringify(refused.content)).toContain('project_not_found');
});

// the server in Rust sends that file and checks by it (docs/rust-server.md); a change here goes into it with
// `npm test -- http -u` in server/
test('contracts/tools.json is what the tools say of themselves', async () => {
  const { port } = await setUp();
  const accept = { accept: 'application/json, text/event-stream' };
  const list = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const { body } = await ask(port, MCP_PATH, accept, list);
  const { tools } = JSON.parse(/^data: (.*)$/m.exec(body)![1]!).result;
  await expect(`${JSON.stringify(tools, null, 2)}\n`).toMatchFileSnapshot(
    '../../contracts/tools.json',
  );
});

test("agents' first calls are answered, two at the same time and right after the start", async () => {
  const { port, id } = await setUp();
  const call = (name: string) => {
    const params = { name, arguments: name === 'list_projects' ? {} : { project: id } };
    const accept = { accept: 'application/json, text/event-stream' };
    const body = { jsonrpc: '2.0', id: 1, method: 'tools/call', params };
    return ask(port, MCP_PATH, accept, JSON.stringify(body));
  };
  const [projects, parts] = await Promise.all([call('list_projects'), call('list_parts')]);
  expect(projects).toMatchObject({ status: 200, body: expect.stringContaining(id) });
  expect(parts).toMatchObject({ status: 200, body: expect.stringContaining('components/button') });
});

test('a taken port is told, not shared', async () => {
  const { port } = await setUp();
  await expect(startServer(makeProgram().program, port)).rejects.toMatchObject({
    code: 'EADDRINUSE',
  });
});

test('the screen hears of previews and writes as they happen', async () => {
  const { url, id } = await setUp();
  const heard = new AbortController();
  onTestFinished(() => heard.abort());
  const stream = await fetch(url + API_PATH + '/events', { signal: heard.signal });
  expect(stream.headers.get('content-type')).toContain('text/event-stream');
  const reader = stream.body!.pipeThrough(new TextDecoderStream()).getReader();
  const post = async (input: object) => {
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
  expect(await post({})).toMatchObject({ status: 409, body: { code: 'preview_required' } });
  const { body } = await post({ dry_run: true });
  expect(await post({ preview: body.preview })).toMatchObject({ status: 200 });
  let text = '';
  while (!text.includes('"kind":"written"')) text += (await reader.read()).value;
  expect(text).toContain('"kind":"previewed"');
  expect(text).toContain('"subject":"--space-8"');
});

test('a file of a compared page is found as the page asks for it, also with a % it did not escape', async () => {
  const css = '.sale { color: #d0664a }\n';
  const files = { 'a.css': css, '100%.txt': 'one', 'img/할인 1+1 100% a.txt': 'two' };
  const { id, serve, commit } = linked(files);
  const values = [{ kind: 'color', value: '#d0664a', name: '--color-clay', group: 'color' }];
  const { preview } = await commit('create_values_from_code', { values });
  const url = await serve();
  // fetch leaves such a % as it stands, as a browser does with the address of a picture
  const get = async (path: string) => {
    const answer = await fetch(`${url}${API_PATH}/pages/${path}`);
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

test('the page is served beside the API, and nothing outside its folder', async () => {
  const page = tempFolder();
  write(page, { 'site/index.html': '<p>page</p>', 'site/assets/a.js': '1', 'secret.txt': 'no' });
  const folder = page + '/site';
  const server = await startServer(makeProgram().program, 0, folder);
  onTestFinished(() => server.close());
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
  expect(await get('/templates?x=1')).toMatchObject({ status: 200, text: '<p>page</p>' });
  expect(await get('/assets/a.js')).toMatchObject({ status: 200, text: '1' });
  for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%5csecret.txt', '/none.js', '/%'])
    expect((await get(path)).status).toBeGreaterThanOrEqual(400);
  expect(await get('/api/v1/ai_access')).toMatchObject({ status: 200 });
});

test('it says how long no call has run, and how many writes can be undone', async () => {
  const { id, program, clock } = linked({ 'a.css': '.sale { color: #d0664a }\n' });
  const server = await startServer(program, 0);
  onTestFinished(() => server.close());
  const quiet = async () => (await fetch(`${server.url}${API_PATH}/quiet`)).json();
  // a page that listens and an agent that is connected are no work
  const heard = new AbortController();
  onTestFinished(() => heard.abort());
  await fetch(server.url + API_PATH + '/events', { signal: heard.signal });
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(server.url + MCP_PATH)));
  onTestFinished(() => client.close());
  clock.now += 700_000;
  await client.listTools();
  expect(await quiet()).toEqual({ seconds: 700, undo: 0 });
  // a call from either side is, also one that is refused, and so is a file of a compared page
  await client.callTool({ name: 'list_projects', arguments: {} });
  expect(await quiet()).toEqual({ seconds: 0, undo: 0 });
  clock.now += 5_000;
  await ask(server.port, `${API_PATH}/list_parts`, {}, '{}');
  expect(await quiet()).toEqual({ seconds: 0, undo: 0 });
  clock.now += 5_000;
  await fetch(`${server.url}${API_PATH}/pages/${id}/none/now/a.css`);
  expect(await quiet()).toEqual({ seconds: 0, undo: 0 });
  // and one that runs, for as long as it runs
  let end = () => {};
  const running = program.work.during(() => new Promise<void>((done) => (end = done)));
  clock.now += 700_000;
  expect(await quiet()).toEqual({ seconds: 0, undo: 0 });
  end();
  await running;
  clock.now += 60_000;
  expect(await quiet()).toEqual({ seconds: 60, undo: 0 });
  const values = [{ kind: 'color', value: '#d0664a', name: '--color-clay', group: 'color' }];
  // asked of this server too: `commit` may ask another one (other-server.ts)
  const create = async (step: object) => {
    const body = JSON.stringify({ project: id, values, ...step });
    return JSON.parse(
      (await ask(server.port, `${API_PATH}/create_values_from_code`, {}, body)).body,
    );
  };
  const { preview } = await create({ dry_run: true });
  await create({ preview });
  expect(await quiet()).toMatchObject({ undo: 1 });
  clock.now += UNDO_FOR;
  expect(await quiet()).toMatchObject({ undo: 0 });
});

test('a call that has come in is answered when the server ends, and a stream does not hold the end', async () => {
  const { id, program } = linked(WEB);
  const server = await startServer(program, 0);
  await fetch(server.url + API_PATH + '/events');
  const begun = vi.spyOn(program.work, 'during');
  const body = JSON.stringify({
    ...{ jsonrpc: '2.0', id: 1, method: 'tools/call' },
    params: { name: 'list_code_values', arguments: { project: id } },
  });
  const calls = [
    ask(server.port, MCP_PATH, { accept: 'application/json, text/event-stream' }, body),
    ask(server.port, `${API_PATH}/list_code_values`, {}, JSON.stringify({ project: id })),
  ];
  // both have come in: what the tools stand on is loaded for the agent's, and each runs its operation
  await vi.waitFor(() => expect(begun).toHaveBeenCalledTimes(3), { interval: 1, timeout: 10_000 });
  const from = Date.now();
  await server.close();
  expect(Date.now() - from).toBeLessThan(8_000);
  for (const answer of await Promise.all(calls)) {
    expect(answer.status).toBe(200);
    expect(answer.body).toContain('values');
  }
});

test('a call that comes in on an open connection while the server ends is answered too', async () => {
  const { id, program } = linked(WEB);
  const server = await startServer(program, 0);
  const late = connect(server.port, '127.0.0.1');
  await once(late, 'connect');
  // Node 26 closes a connection nothing has come in on as soon as the server ends: its first line is there before
  late.write(`POST ${API_PATH}/list_code_values HTTP/1.1\r\n`);
  await ask(server.port, `${API_PATH}/list_projects`); // connected after it, so the server has both
  let finish!: () => void;
  const running = program.work.during(() => new Promise<void>((done) => (finish = done)));
  const ended = server.close();
  const body = JSON.stringify({ project: id });
  late.write(
    `Host: 127.0.0.1:${server.port}\r\n` +
      `Content-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n${body}`,
  );
  const [answer] = (await once(late, 'data')) as [Buffer];
  expect(answer.toString()).toContain('HTTP/1.1 200 OK');
  finish();
  await Promise.all([running, ended]);
  await expect(ask(server.port, `${API_PATH}/list_projects`)).rejects.toThrow('ECONNREFUSED');
});

test('with the port taken the screen alone is served, and says why', async () => {
  const page = tempFolder();
  write(page, { 'index.html': '<p>page</p>' });
  const server = await startScreenOnly(page, 47180);
  onTestFinished(() => server.close());
  const access = await fetch(server.url + API_PATH + '/ai_access');
  expect(await access.json()).toEqual({ on: false, port: 47180, why: 'port_taken' });
  expect((await ask(server.port, API_PATH + '/list_projects')).status).toBe(503);
  expect((await fetch(server.url + API_PATH + '/quiet')).status).toBe(503);
  expect(await (await fetch(server.url + '/')).text()).toBe('<p>page</p>');
});
