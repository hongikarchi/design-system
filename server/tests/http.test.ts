import { request } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, onTestFinished, test } from 'vitest';
import { API_PATH, MCP_PATH } from '../../contracts/operations.ts';
import { startServer } from '../src/http.ts';
import { operations } from '../src/operations/index.ts';
import { makeProgram, makeProject, WEB } from './fixture.ts';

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
