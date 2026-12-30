import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import type { ApiErrorBody, Note } from '../../contracts/operations.ts';
import { codeOf, git, read, write, type Files } from './fixture.ts';
import { BESIDE, INSTEAD } from './other-server.ts';
import { FRESH, PRESET, setUp } from './preset-fixture.ts';

/* `update_look`: the look's name on the page's <html> tag, and what the look needs. */

const INK = 'src/tokens/ui/themes/ink.css';
/** The office's preset in small: a look with rules of its own, and one for the check of the parts. */
const LOOKS: Files = {
  ...PRESET,
  [INK]: `:root[data-theme='ink'] {\n  --edge: var(--line-thin);\n  --color-ink: var(--raw-ink);\n}\n:root[data-theme='ink'] .ui-button { border: var(--edge) solid; }\n`,
  'src/tokens/ui/themes/sample.css': `:root[data-theme='sample'] {\n  --color-ink: red;\n}\n`,
  'src/tokens/tokens.css': `@import './ui/values.css';\n@import './ui/dark.css';\n@import './ui/themes/ink.css';\n`,
};
const page = (tag: string): string => `<!doctype html>\n${tag}\n<body>{{ body }}</body>\n</html>\n`;
const PAGE = page('<html lang="ko">');
const told = (notes: Note[]) => Object.fromEntries(notes.map(({ code, list }) => [code, list]));

/** A project that took the whole preset, with this page. */
async function whole(html: string | Buffer = PAGE) {
  const all = setUp({ ...FRESH, 'index.html': html }, LOOKS);
  await all.commit('create_design_system', { preset: 'office' });
  return all;
}
/** A project that took one part. */
async function selected(html = PAGE) {
  const all = setUp(
    { 'index.html': html, 'src/tokens/tokens.css': ':root {\n  --own: 1px;\n}\n' },
    LOOKS,
  );
  await all.commit('create_part', { preset: 'office', part: 'mark' });
  return all;
}
async function refusal(task: Promise<unknown>): Promise<ApiErrorBody> {
  return task.then(
    () => {
      throw new Error('not refused');
    },
    (error: unknown) => error as ApiErrorBody,
  );
}

test('a look is named on the tag, and every other byte of the page stays', async () => {
  const html = `\uFEFF<!-- <html data-theme="x"> -->\r\n<!DOCTYPE html>\r\n<HTML  lang='ko'\r\n  class="a > b" >\r\n<title><html></title>한글 {{ later }}\n`;
  const { root, commit, read: ask } = await whole(html);
  expect((await ask('get_project')).look).toEqual({ id: 'default' });
  const { written, notes } = await commit('update_look', { look: 'ink' });
  expect(written).toEqual(['index.html']);
  expect(notes).toEqual([]);
  expect(read(root, 'index.html')).toBe(
    html.replace('class="a > b"', 'class="a > b" data-theme="ink"'),
  );
  expect((await ask('get_project')).look).toEqual({ id: 'ink' });
  await commit('update_look', { look: 'default' });
  expect(read(root, 'index.html')).toBe(html);
});

const TAGS: [string, string, string][] = [
  [
    `<html data-theme="default" lang="ko">`,
    `<html data-theme="ink" lang="ko">`,
    `<html data-theme="default" lang="ko">`,
  ],
  [
    `<html data-theme='' lang="ko">`,
    `<html data-theme='ink' lang="ko">`,
    `<html data-theme='' lang="ko">`,
  ],
  [
    `<html DATA-THEME lang="ko">`,
    `<html DATA-THEME="ink" lang="ko">`,
    `<html DATA-THEME lang="ko">`,
  ],
  [`<html data-theme=ink>`, `<html data-theme=ink>`, `<html>`],
  [
    `<html\n  data-theme = "ink"\n  lang="ko">`,
    `<html\n  data-theme = "ink"\n  lang="ko">`,
    `<html\n  lang="ko">`,
  ],
];
test('a tag that has the attribute already, in whatever form, takes a look and lets go of it', async () => {
  const { root, commit } = await whole();
  for (const [tag, ink, plain] of TAGS)
    for (const [look, after] of [
      ['ink', ink],
      ['default', plain],
    ] as const) {
      write(root, { 'index.html': page(tag) });
      if (after === tag) continue;
      await commit('update_look', { look });
      expect(read(root, 'index.html')).toBe(page(after));
    }
});

const BY_HAND: [string, string][] = [
  ['no_tag', '<div id="root"></div>\n'],
  ['no_tag', '<!doctype html>\n<!-- <html> -->\n<div id="root"></div>\n'],
  ['no_tag', page('<html lang="ko" class="a"b">')],
  ['no_tag', '<html lang="ko"'],
  ['several_tags', page('<html lang="ko">') + page('<html lang="en">')],
  ['templated', page('<html lang="{{ lang }}">')],
  ['templated', page('<html <?php attributes() ?>>')],
  ['templated', page('<html lang="%LANG%">')],
  ['templated', `{% if dark %}${page('<html data-theme="ink">')}`],
  ['other_value', page('<html data-theme="light">')],
  ['other_value', page('<html data-theme="sample">')],
  ['other_value', page('<html data-mode="dark">')],
  ['other_value', page('<html data-theme="ink" data-theme="dark">')],
];
test('a page the program cannot be sure of is left to a person', async () => {
  const { root, preview, read: ask } = await whole();
  for (const [reason, html] of BY_HAND) {
    write(root, { 'index.html': html });
    const said = await refusal(preview('update_look', { look: 'ink' }));
    expect(said, html).toMatchObject({ code: 'page_by_hand', reason, list: ['index.html'] });
    expect((await ask('get_project')).look).toMatchObject({
      id: null,
      problem: { code: 'page_by_hand', reason },
    });
  }
});

test('no page, and a page that is not UTF-8, are refused', async () => {
  const { root, preview } = await whole();
  fs.rmSync(path.join(root, 'index.html'));
  expect(await refusal(preview('update_look', { look: 'ink' }))).toMatchObject({
    code: 'page_by_hand',
    reason: 'no_page',
  });
  write(root, { 'index.html': Buffer.from([0x3c, 0x68, 0xc7, 0xd1]) });
  expect(await codeOf(() => preview('update_look', { look: 'ink' }))).toBe('unreadable_file');
});

test('a page that is a link out of the project is not written', async () => {
  const { root, preview } = await whole();
  const outside = path.join(path.dirname(root), 'elsewhere');
  write(outside, { 'index.html': PAGE });
  fs.rmSync(path.join(root, 'index.html'));
  try {
    fs.symlinkSync(path.join(outside, 'index.html'), path.join(root, 'index.html'));
  } catch {
    return; // Windows lets only some accounts make a link to a file
  }
  expect(await codeOf(() => preview('update_look', { look: 'ink' }))).toBe('outside_project');
  expect(read(outside, 'index.html')).toBe(PAGE);
});

test('only a look a project can wear is taken, and only by a project from a preset', async () => {
  const { preview } = await whole();
  for (const look of ['sample', 'none', '../ink'])
    expect(await refusal(preview('update_look', { look }))).toMatchObject({
      code: 'look_not_found',
      list: ['default', 'ink'],
    });
  const own = setUp(
    { 'index.html': PAGE, 'src/tokens/tokens.css': ':root {\n  --own: 1px;\n}\n' },
    LOOKS,
  );
  expect(await codeOf(() => own.preview('update_look', { look: 'ink' }))).toBe('not_from_preset');
  expect((await own.read('get_project')).look).toBeNull();
});

test('a project that took parts one by one gets the whole look: its file, its values, its import', async () => {
  const { root, commit, preview } = await selected();
  const { written } = await commit('update_look', { look: 'ink' });
  expect(written.sort()).toEqual([
    'design-system.json',
    'index.html',
    'src/tokens/tokens.css',
    INK,
  ]);
  expect(read(root, INK)).toBe(LOOKS[INK]);
  const values = read(root, 'src/tokens/tokens.css');
  expect(values.startsWith(`@import './ui/themes/ink.css';\n`)).toBe(true);
  for (const name of ['--own', '--line-thin', '--raw-ink'])
    expect(values).toMatch(new RegExp(`${name}: `));
  expect(values).not.toContain('--raw-paper');
  const record = JSON.parse(read(root, 'design-system.json'));
  expect(record.map.tokens).toEqual({ [INK]: 'ui/themes/ink.css' });
  expect(Object.keys(record.files)).toContain(INK);
  // nothing is left to bring the second time, nor on the way back
  expect((await preview('update_look', { look: 'ink' })).files).toEqual([]);
  expect((await commit('update_look', { look: 'default' })).written).toEqual(['index.html']);
});

test('a test that reads every value file does not count as loading the look', async () => {
  const map = { tokens: { 'styles/a.css': 'a.css', 'styles/b.css': 'b.css' } };
  const { root, commit, preview } = setUp(
    {
      'index.html': PAGE,
      'design-system.map.json': JSON.stringify(map),
      'styles/a.css': ':root {\n  --a: 1px;\n}\n',
      'styles/b.css': ':root {\n  --b: 1px;\n}\n',
      'src/tokens/tokens.test.ts': `const files = import.meta.glob('./**/*.css', { eager: true });\n`,
    },
    LOOKS,
  );
  const wish = { look: 'ink', file: 'styles/b.css' };
  await commit('create_part', { preset: 'office', part: 'mark', file: 'styles/a.css' });
  await commit('update_look', wish);
  const loads = `@import '../src/tokens/ui/themes/ink.css';\n`;
  const values = read(root, 'styles/b.css');
  expect(values.startsWith(loads)).toBe(true);
  // Nothing but the import is lacking: the person still says which of the two loads it.
  write(root, { 'styles/b.css': values.replace(loads, '') });
  await expect(preview('update_look', { look: 'ink' })).rejects.toMatchObject({
    code: 'file_required',
    list: ['styles/a.css', 'styles/b.css'],
    next: ['update_look'],
  });
  await commit('update_look', wish);
  expect(read(root, 'styles/b.css')).toBe(values);
});

test('an older file of a look is brought up to date, and one the project changed stays', async () => {
  const { root, presetRoot, commit, preview } = await whole();
  write(presetRoot, { [INK]: `${LOOKS[INK] as string}.ui-tag { border: var(--edge) solid; }\n` });
  git(presetRoot, 'commit', '-q', '-a', '-m', 'next');
  const shown = await preview('update_look', { look: 'ink' });
  expect(shown.files.map((file) => file.path)).toContain(INK);
  write(root, { [INK]: `${LOOKS[INK] as string}/* mine */\n` });
  const { written, notes } = await commit('update_look', { look: 'ink' });
  expect(written).toEqual(['index.html']);
  expect(told(notes)).toEqual({ kept: [INK] });
});

test('a value file with the import of a look still follows the preset', async () => {
  const before: Files = { ...LOOKS, 'src/tokens/tokens.css': PRESET['src/tokens/tokens.css']! };
  delete before[INK];
  const all = setUp({ ...FRESH, 'index.html': PAGE }, before);
  await all.commit('create_design_system', { preset: 'office' });
  write(all.presetRoot, {
    [INK]: LOOKS[INK]!,
    'src/tokens/tokens.css': LOOKS['src/tokens/tokens.css']!,
  });
  git(all.presetRoot, 'add', '-A');
  git(all.presetRoot, 'commit', '-q', '-m', 'next');
  await all.commit('update_look', { look: 'ink' });
  expect(read(all.root, 'src/tokens/tokens.css')).toContain(`@import './ui/themes/ink.css';`);
  const { kept } = await all.commit('update_design_system', { preset: 'office' });
  expect(kept).toEqual([]);
  expect(read(all.root, 'src/tokens/tokens.css')).toBe(LOOKS['src/tokens/tokens.css']);
});

test('a page saved after the preview is not written over', async () => {
  const { root, id, call, preview } = await whole();
  const shown = await preview('update_look', { look: 'ink' });
  write(root, { 'index.html': page('<html lang="en">') });
  const input = { project: id, look: 'ink', preview: shown.preview };
  expect(await codeOf(() => call('update_look', input))).toBe('preview_stale');
  expect(read(root, 'index.html')).toBe(page('<html lang="en">'));
});

test('a look is taken back for a day, unless a file of it changed since', async () => {
  const { root, clock, commit, preview } = await selected();
  const values = read(root, 'src/tokens/tokens.css');
  const dress = async () => (await commit('update_look', { look: 'ink' })).preview;
  await commit('undo_write', { write: await dress() });
  expect(read(root, 'index.html')).toBe(PAGE);
  expect(read(root, 'src/tokens/tokens.css')).toBe(values);
  expect(fs.existsSync(path.join(root, INK))).toBe(false);

  const dressing = await dress();
  const dressed = read(root, 'index.html');
  write(root, { 'index.html': dressed + '<!-- mine -->\n' });
  expect(await codeOf(() => preview('undo_write', { write: dressing }))).toBe('preview_stale');
  write(root, { 'index.html': dressed });
  if (INSTEAD || BESIDE) return; // the clock is this code's own
  clock.now += 24 * 60 * 60 * 1000 + 1;
  expect(await codeOf(() => preview('undo_write', { write: dressing }))).toBe('preview_unknown');
});
