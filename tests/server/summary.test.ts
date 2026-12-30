import { expect, test } from 'vitest';
import { MCP_PATH, type OperationName } from '../../contracts/operations.ts';
import type { PreviewPageText, PreviewSummary } from '../../contracts/operations.ts';
import { codeOf, linked, WEB, type Files } from './fixture.ts';
import type { RunningServer } from './running-server.ts';

/* What an agent is told of a write: enough to say yes or no, and short. The limits are the server's own
   (server/src/write/summary.rs), and so are the tests of what is cut where. */

const FRESH: Files = { 'README.md': 'a site\n', 'tsconfig.json': '{}\n' };
const NAMED = 60;
const PAGE_FILES = 200;

/** What a tool answers, as the agent reads it. */
async function told<T>(server: RunningServer, name: OperationName, input: object): Promise<T> {
  const answer = await fetch(server.url + MCP_PATH, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      connection: 'close',
    },
    body: JSON.stringify({
      ...{ jsonrpc: '2.0', id: 1, method: 'tools/call' },
      params: { name, arguments: input },
    }),
  });
  const { result } = JSON.parse(/^data: (.*)$/m.exec(await answer.text())![1]!);
  return JSON.parse(result.content[0].text) as T;
}

test('a small change is told whole', async () => {
  const { id, start } = linked(WEB);
  const changes = [{ name: '--color-accent', value: '#111111' }];
  const input = { project: id, changes, dry_run: true };
  const short = await told<PreviewSummary>(await start(), 'update_value', input);
  expect(short).toMatchObject({
    branch: 'main',
    total: { files: 1, added: 0, changed: 1, deleted: 0 },
    folders: [],
    also: { values: ['--color-focus', '--color-veil'], parts: ['button'] },
    left_out: null,
  });
  expect(short.files[0]).toMatchObject({ path: 'src/tokens/tokens.css', added: 1, removed: 1 });
  expect(short.files[0]!.diff).toContain('-  --color-accent: #d0664a;');
  expect(short.files[0]!.diff).toContain('+  --color-accent: #111111;');
});

test('a whole preset is told within a fixed size, and the rest is read file by file', async () => {
  const { id, start, call } = linked(FRESH);
  const input = { project: id, preset: 'office', dry_run: true };
  const short = await told<PreviewSummary>(await start(), 'create_design_system', input);
  expect(JSON.stringify(short).length).toBeLessThan(40_000);
  expect(short.total.files).toBeGreaterThan(400);
  expect(short.folders.reduce((sum, folder) => sum + folder.files, 0) + short.files.length).toBe(
    short.total.files,
  );
  expect(short.folders.length).toBeLessThanOrEqual(NAMED);
  expect(short.left_out).toMatch(/files are told by folder only.*get_preview/);

  const shown = { project: id, preview: short.preview };
  const read = (input: object) => call('get_preview', { ...shown, ...input });
  const paths: string[] = [];
  for (let from: number | null = 0; from !== null;) {
    const page: Awaited<ReturnType<typeof read>> = await read({ from });
    expect(page.files.length).toBeLessThanOrEqual(PAGE_FILES);
    paths.push(...page.files.map((file) => file.path));
    from = page.next;
  }
  const { files } = (await call('list_activity', { project: id }))[0]!;
  expect(paths).toEqual(files.map((file) => file.path));
  expect(paths).toHaveLength(short.total.files);
  const folder = await read({ path: 'src/components/button/' });
  expect(folder.files.map((file) => file.path)).toContain('src/components/button/Button.tsx');

  // a long file, page after page, gives every line it adds
  const path = 'src/lib/ui/ui.css';
  let lines = 0;
  for (let from: number | null = 0; from !== null;) {
    const page: Awaited<ReturnType<typeof read>> = await read({ path, from });
    lines += page.lines.filter((line) => line.kind === 'add').length;
    const text = await told<PreviewPageText>(await start(), 'get_preview', {
      ...shown,
      ...{ path, from },
    });
    expect(JSON.stringify(text).length).toBeLessThan(40_000);
    from = page.next;
  }
  expect(lines).toBe(files.find((file) => file.path === path)!.left_out);
  expect(await codeOf(() => read({ path: 'src/nothing' }))).toBe('invalid_input');
  expect(await codeOf(() => read({ preview: 'other' }))).toBe('preview_unknown');
});

test('the activity and the write stay short', async () => {
  const { id, commit, start } = linked(WEB);
  const value = { name: '--color-a', value: '#111111', group: 'color' };
  const shown = await commit('create_value', value);
  expect(await told(await start(), 'list_activity', { project: id })).toMatchObject([
    { id: shown.preview, state: 'written', files: 1 },
  ]);
  const input = { project: id, name: '--color-a' };
  const { preview } = await told<PreviewSummary>(await start(), 'delete_value', {
    ...input,
    dry_run: true,
  });
  expect(await told(await start(), 'delete_value', { ...input, preview })).toEqual({
    written: 1,
    files: ['src/tokens/tokens.css'],
  });
});

test('a line that is cut keeps its last character whole', async () => {
  const face = '\u{1F600}';
  const long = `/* ${'a'.repeat(1_996)}${face} and more */`;
  const { id, call, preview } = linked({
    ...WEB,
    'src/tokens/tokens.css': `${long}\n:root {\n  --x: 1px;\n}\n`,
  });
  const shown = await preview('update_value', { changes: [{ name: '--x', value: '2px' }] });
  const page = await call('get_preview', {
    project: id,
    preview: shown.preview,
    path: 'src/tokens/tokens.css',
  });
  expect(page.lines.find((line) => line.old === 1)!.text).toBe(
    `/* ${'a'.repeat(1_996)}… (14 more characters)`,
  );
});
