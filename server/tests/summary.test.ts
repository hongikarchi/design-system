import { expect, test } from 'vitest';
import type { Preview, PreviewPageText, PreviewSummary } from '../../contracts/operations.ts';
import { operations } from '../src/operations/index.ts';
import {
  ALL_DIFFS,
  diffText,
  forAgent,
  NAMED,
  NOTE,
  summarizePreview,
} from '../src/write/summary.ts';
import { PAGE_FILES } from '../src/write/writes.ts';
import { codeOf, linked, WEB, type Files } from './fixture.ts';

/** A preset of many files, as large as the office's. */
const office = { preset: 'office' };
const FRESH: Files = { 'README.md': 'a site\n', 'tsconfig.json': '{}\n' };

test('a small change is told whole', async () => {
  const { preview } = linked(WEB);
  const whole = await preview('update_value', {
    changes: [{ name: '--color-accent', value: '#111111' }],
  });
  const told = summarizePreview(whole);
  expect(told).toMatchObject({
    preview: whole.preview,
    branch: 'main',
    total: { files: 1, added: 0, changed: 1, deleted: 0 },
    folders: [],
    also: whole.also,
    left_out: null,
  });
  expect(told.files[0]).toMatchObject({ path: 'src/tokens/tokens.css', added: 1, removed: 1 });
  expect(told.files[0]!.diff).toBe(diffText(whole.files[0]!.lines));
  expect(told.files[0]!.diff).toContain('-  --color-accent: #d0664a;');
});

test('a whole preset is told within a fixed size, and the rest is read file by file', async () => {
  const { id, call, preview } = linked(FRESH);
  const whole = await preview('create_design_system', office);
  const told: PreviewSummary = summarizePreview(whole);
  expect(JSON.stringify(told).length).toBeLessThan(40_000);
  expect(told.total.files).toBe(whole.files.length);
  expect(told.folders.reduce((sum, folder) => sum + folder.files, 0) + told.files.length).toBe(
    whole.files.length,
  );
  expect(told.folders.length).toBeLessThanOrEqual(NAMED);
  expect(told.left_out).toMatch(/files are told by folder only.*get_preview/);

  const read = async (input: object) =>
    call('get_preview', { project: id, preview: whole.preview, ...input });
  const paths: string[] = [];
  for (let from: number | null = 0; from !== null;) {
    const page: Awaited<ReturnType<typeof read>> = await read({ from });
    expect(page.files.length).toBeLessThanOrEqual(PAGE_FILES);
    paths.push(...page.files.map((file) => file.path));
    from = page.next;
  }
  expect(paths).toEqual(whole.files.map((file) => file.path));
  const folder = await read({ path: 'src/components/button/' });
  expect(folder.files.map((file) => file.path)).toContain('src/components/button/Button.tsx');

  // a long file, page after page, gives every line it adds
  const path = 'src/lib/ui/ui.css';
  let lines = 0;
  for (let from: number | null = 0; from !== null;) {
    const page: Awaited<ReturnType<typeof read>> = await read({ path, from });
    lines += page.lines.filter((line) => line.kind === 'add').length;
    const text = forAgent(
      operations.find((one) => one.name === 'get_preview')!,
      page,
    ) as PreviewPageText;
    expect(JSON.stringify(text).length).toBeLessThan(ALL_DIFFS * 2);
    from = page.next;
  }
  expect(lines).toBe(folderFile(whole, path));
  expect(await codeOf(() => read({ path: 'src/nothing' }))).toBe('invalid_input');
  expect(await codeOf(() => read({ preview: 'other' }))).toBe('preview_unknown');
});
test('the lines of a folder are counted, also those of files too long to show', async () => {
  const long = (mark: string): string =>
    Array.from({ length: 4_000 }, (_, i) => `${mark} ${i}\n`).join('');
  const files = Object.fromEntries(
    Array.from({ length: NAMED + 1 }, (_, i) => [`src/lib/ui/f${i}.ts`, 'a\nb\n']),
  );
  const { program, id, root } = linked({ ...WEB, ...files, 'src/lib/ui/f0.ts': long('a') });
  const whole = (await program.writes.run({
    operation: 'update_design_system',
    project: { id, root },
    input: { dry_run: true },
    subject: 'x',
    source: 'agent',
    plan: () => ({
      changes: Object.keys(files).map((path) => ({
        path,
        after: path.endsWith('/f0.ts') ? long('b') : 'a\nc\n',
      })),
      places: ['src'],
    }),
  })) as Preview;
  expect(whole.files.find((file) => file.path.endsWith('/f0.ts'))).toMatchObject({
    left_out: 8_000,
    left_out_counts: { added: 4_000, removed: 4_000 },
    lines: [],
  });
  expect(summarizePreview(whole).folders).toMatchObject([
    { path: 'src/lib/ui', change: 'changed', files: NAMED + 1, lines: 8_000 + NAMED * 2 },
  ]);
});
const folderFile = (whole: { files: { path: string; left_out?: number }[] }, path: string) =>
  whole.files.find((file) => file.path === path)!.left_out;

test('what is too long for a summary is said, and the activity and the write stay short', async () => {
  const long = Object.fromEntries(
    Array.from({ length: 70 }, (_, i) => [`src/components/part-${i}/P.css`, 'a {\n}\n']),
  );
  const { program, commit, read } = linked({
    ...WEB,
    'src/tokens/tokens.css': `:root {\n${'  --x: 1px;\n'.repeat(3)}}\n`,
    ...long,
  });
  const shown = await commit('create_value', {
    name: '--color-a',
    value: '#111111',
    group: 'color',
  });
  const list = operations.find((one) => one.name === 'list_activity')!;
  expect(forAgent(list, await read('list_activity'))).toMatchObject([
    { id: shown.preview, state: 'written', files: 1 },
  ]);
  const write = operations.find((one) => one.name === 'create_value')!;
  expect(forAgent(write, { files: ['a'] })).toEqual({ written: 1, files: ['a'] });
  expect(forAgent(write, { files: Object.keys(long) })).toEqual({ written: 70 });

  const big = program.writes.activity()[0]!.files[0]!;
  const told = summarizePreview({
    preview: 'p',
    expires_at: '',
    branch: null,
    also: { values: [], parts: [] },
    notes: [{ code: 'kept', message: 'x'.repeat(5_000), list: [] }],
    files: [{ ...big, lines: [{ kind: 'add', new: 1, text: 'y'.repeat(ALL_DIFFS) }] }, big],
  });
  expect(told.files.map((file) => file.diff)).toEqual(['… 1 more lines', diffText(big.lines)]);
  expect(told.left_out).toMatch(/of 1 named files the lines.*1 notes are cut/);
  const lines = Array.from({ length: 3_000 }, (_, i) => ({
    kind: 'add' as const,
    new: i,
    text: 'z',
  }));
  const [cut] = summarizePreview({
    preview: 'p',
    expires_at: '',
    branch: null,
    also: { values: [], parts: [] },
    notes: [],
    files: [{ ...big, lines: [...lines, ...lines] }],
  }).files;
  const parts = cut!.diff!.split('\n');
  expect(parts.at(-1)).toBe(`… ${6_000 - (parts.length - 1)} more lines`);
});

test('a text that is cut keeps its last character whole', async () => {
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
  const message = 'x'.repeat(NOTE - 1);
  const told = summarizePreview({
    ...shown,
    notes: [{ code: 'kept', message: `${message}${face} and more`, list: [] }],
  });
  expect(told.notes[0]).toBe(`${message}…`);
});
