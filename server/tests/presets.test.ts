import type { Note } from '../../contracts/operations.ts';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { withImport } from '../src/preset/load-fonts.ts';
import { BUILT_IN, openPreset } from '../src/preset/presets.ts';
import {
  codeOf,
  git,
  linked,
  makeProject,
  PLACEHOLDER,
  read,
  write,
  type Files,
} from './fixture.ts';

/** A small preset with what the office's has: systems taken whole, a theme, fonts, a picture, a helper for tests. */
const PRESET: Files = {
  'design-system.map.json': JSON.stringify({
    tokens: { 'src/tokens/ui': 'ui', 'src/tokens/tokens.css': 'tokens.css' },
    components: {
      'src/components/button': 'button',
      'src/components/tag': 'tag',
      'src/components/mark': 'mark',
    },
    lib: { 'src/lib/ui': 'ui', 'src/lib/catalog/markup.ts': 'catalog/markup.ts' },
    fonts: { 'public/fonts': '.' },
    images: { 'public/images/brand': 'brand' },
  }),
  'src/tokens/tokens.css': `@import './ui/values.css';\n@import './ui/dark.css';\n`,
  'src/tokens/ui/values.css': `:root {
  --raw-ink: #121212;
  --raw-paper: #fafaf8;
  --raw-face: 'Inter Variable', sans-serif;
  --color-ink: var(--raw-ink);
  --color-line: var(
    --raw-ink
  ); /* the same */
  --type-body-font-family: var(--raw-face);
  /* prettier-ignore */
  --line-thin: 0.30;
  --color-unused: #ff0000;
}
`,
  'src/tokens/ui/dark.css': `:root[data-theme='dark'],\n:root[data-mode='dark'] {\n  --color-ink: var(--raw-paper);\n}\n`,
  'src/components/button/Button.tsx': `import '../../lib/ui/ui.css';\nimport { cx } from '../../lib/ui/cx';\nexport const Button = () => <button className={cx('ui-button')} />;\n`,
  'src/components/button/Button.test.tsx': `import { match } from '../../lib/catalog/markup';\nmatch();\n`,
  'src/components/tag/Tag.tsx': `import { Button } from '../button/Button';\nconst tone = 'thin';\nexport const Tag = () => <i style={{ borderWidth: \`var(--line-\${tone})\` }}><Button /></i>;\n`,
  'src/components/mark/Mark.tsx': `export const Mark = () => <img src="/images/brand/mark.png" />;\n`,
  'src/lib/ui/ui.css': `/* not var(--color-unused) */\n.ui-button { color: var(--color-ink); border-color: var(--color-line); font-family: var(--type-body-font-family); }\n`,
  'src/lib/ui/cx.ts': `export const cx = (name: string): string => name;\n`,
  'src/lib/catalog/markup.ts': `export const match = (): void => {};\n`,
  'src/lib/catalog/catalog.json': JSON.stringify({
    topics: [
      {
        system: 'ui',
        items: [
          { id: 'button', kind: 'component', html: { class: 'ui-button' } },
          { id: 'stepper', kind: 'component', html: { class: 'ui-stepper' } },
        ],
      },
    ],
  }),
  'src/pages/Own.tsx': `the preset's own page\n`,
  'public/fonts/fonts.css': `@font-face { font-family: 'Inter Variable'; src: url(inter/inter.woff2); }\n`,
  'public/fonts/inter/inter.woff2': Buffer.from([0, 1, 2, 255]),
  'public/images/brand/mark.png': Buffer.from([137, 0, 80]),
};
/** The button the web template starts a project with. */
const SCAFFOLD_CSS = `.button {
  padding: var(--space-8) var(--space-16);
  border: 1px solid var(--color-line);
  background: var(--color-background);
  color: var(--color-text);
  font: inherit;
}
`;
const FRESH: Files = {
  'src/tokens/tokens.css': PLACEHOLDER,
  'src/tokens/tokens.ts': `// Design system: not set (docs/DESIGN.md).\nexport const tokens = { color: { text: '#111111' } } as const;\n`,
  'src/tokens/tokens.test.ts': `the template's test\n`,
  'src/components/button/Button.css': SCAFFOLD_CSS,
  'src/lib/.gitkeep': '',
  'public/fonts/.gitkeep': '',
  'docs/DESIGN.md': `# Design\n\nDesign system: not set\n`,
  'index.html': `<div id="root"></div>\n`,
  'tsconfig.json': '{}\n',
};
const PART = { preset: 'small', part: 'button' };

function setUp(files: Files = FRESH, preset: Files = PRESET) {
  const project = linked(files);
  const root = makeProject(preset);
  project.program.presets = [
    { id: 'small', name: 'Small', root, catalog: 'src/lib/catalog/catalog.json' },
  ];
  return { ...project, presetRoot: root, version: git(root, 'rev-parse', 'HEAD').trim() };
}
const sha = (data: Buffer): string => createHash('sha256').update(data).digest('hex');
const has = (root: string, file: string): boolean => fs.existsSync(path.join(root, file));

const said = (notes: Note[]): string => notes.map((note) => note.message).join('\n');

test('a preset says what it holds and which part brings each item', async () => {
  const { call, version } = setUp();
  const small = { id: 'small', name: 'Small', version, values: 8, parts: 4 };
  expect(await call('list_presets')).toEqual([small]);
  expect(await call('get_preset', { preset: 'small' })).toEqual({
    ...small,
    offers: [
      { id: 'button', path: 'src/components/button', whole: false },
      { id: 'tag', path: 'src/components/tag', whole: false },
      { id: 'mark', path: 'src/components/mark', whole: false },
      { id: 'lib/ui', path: 'src/lib/ui', whole: true },
    ],
    items: { button: 'button', stepper: 'lib/ui' },
  });
  expect(await codeOf(() => call('get_preset', { preset: 'other' }))).toBe('preset_not_found');
});

test('the office preset can be read, and every item is brought by a part it offers', async () => {
  const { call, program } = linked(FRESH);
  expect(program.presets).toBe(BUILT_IN);
  const office = await call('get_preset', { preset: 'office' });
  const offered = new Set(office.offers.map((part) => part.id));
  expect(office.offers.filter((part) => part.whole).map((part) => part.id)).toEqual([
    'lib/ui',
    'lib/drawing',
    'lib/layout',
    'lib/templates',
  ]);
  expect(Object.keys(office.items).length).toBeGreaterThan(300);
  expect(Object.values(office.items).filter((part) => !offered.has(part))).toEqual([]);
  expect(office.items).toMatchObject({ button: 'button', page: 'layout-page' });
  expect(openPreset(BUILT_IN[0]!).files.length).toBeGreaterThan(400);
});

test('a project with placeholders gets an empty design system first, then a part', async () => {
  const { root, read: ask, preview, commit } = setUp();
  await expect(preview('create_part', PART)).rejects.toMatchObject({
    code: 'no_layout',
    next: ['create_design_system'],
  });
  const { files, notes } = await commit('create_design_system', {});
  expect(files.map((file) => file.path)).toEqual(['src/tokens/tokens.css', 'src/tokens/tokens.ts']);
  expect(said(notes)).toContain('docs/DESIGN.md');
  expect(read(root, 'src/tokens/tokens.css')).toMatch(/:root \{\n\}\n$/);
  expect(read(root, 'src/tokens/tokens.ts')).toContain('tokens = {} as const');
  expect(has(root, 'design-system.json')).toBe(false);
  expect(await ask('get_project')).toMatchObject({ design_system: true, preset: null });
  expect(await codeOf(() => preview('create_design_system', {}))).toBe('has_design_system');
  await commit('create_value', { name: '--color-own', value: '#010203', group: 'color' });
  await commit('create_part', PART);
  expect(read(root, 'src/tokens/tokens.css')).toContain('--color-own: #010203;');
});

test('a part comes with what it needs: parts, values to the end, themes, fonts, the record', async () => {
  const { root, presetRoot, version, read: ask, commit } = setUp();
  await commit('create_design_system', {});
  const { written, notes } = await commit('create_part', PART);
  expect(written.sort()).toEqual([
    'design-system.json',
    'public/fonts/.gitkeep',
    'public/fonts/fonts.css',
    'public/fonts/inter/inter.woff2',
    'src/components/button/Button.css',
    'src/components/button/Button.test.tsx',
    'src/components/button/Button.tsx',
    'src/lib/.gitkeep',
    'src/lib/catalog/markup.ts',
    'src/lib/ui/cx.ts',
    'src/lib/ui/ui.css',
    'src/tokens/tokens.css',
    'src/tokens/tokens.ts',
  ]);
  expect(has(root, 'src/components/button/Button.css')).toBe(false);
  expect(read(root, 'src/tokens/tokens.css')).toMatch(
    /:root \{\n {2}--raw-ink: #121212;\n {2}--raw-paper: #fafaf8;\n {2}--raw-face: 'Inter Variable', sans-serif;\n {2}--color-ink: var\(--raw-ink\);\n {2}--color-line: var\(--raw-ink\);\n {2}--type-body-font-family: var\(--raw-face\);\n\}\n\n:root\[data-theme='dark'\],\n:root\[data-mode='dark'\] \{\n {2}--color-ink: var\(--raw-paper\);\n\}\n$/,
  );
  expect(read(root, 'src/tokens/tokens.ts')).toContain(`ink: '#121212'`);
  expect(said(notes)).toContain('lib/catalog, lib/ui');
  expect(said(notes)).toContain('/fonts/fonts.css');

  const record = JSON.parse(read(root, 'design-system.json'));
  expect(record).toMatchObject({
    version: 1,
    source: { commit: version },
    map: {
      components: { 'src/components/button': 'button' },
      lib: { 'src/lib/ui': 'ui', 'src/lib/catalog/markup.ts': 'catalog/markup.ts' },
      fonts: { 'public/fonts': '.' },
    },
  });
  expect(record.files['public/fonts/inter/inter.woff2']).toEqual({
    from: 'public/fonts/inter/inter.woff2',
    sha256: sha(fs.readFileSync(path.join(presetRoot, 'public/fonts/inter/inter.woff2'))),
  });
  expect(Object.keys(record.files)).toHaveLength(7);
  expect(await ask('get_project')).toMatchObject({
    preset: { id: 'small', name: 'Small', version },
  });
  expect((await ask('list_parts')).map((part) => part.id)).toContain('lib/ui');
});

test('a second part brings only what is missing, and one the project has is refused', async () => {
  const { root, presetRoot, version, preview, commit } = setUp();
  await commit('create_design_system', {});
  await commit('create_part', PART);
  expect(await codeOf(() => preview('create_part', PART))).toBe('part_exists');
  await expect(preview('create_part', { ...PART, part: 'lib/catalog' })).rejects.toMatchObject({
    code: 'part_not_found',
    next: ['get_preset'],
  });
  // the preset has moved on since
  write(presetRoot, { 'README.md': 'newer\n' });
  git(presetRoot, 'add', '-A');
  git(presetRoot, 'commit', '-q', '-m', 'newer');
  const { written } = await commit('create_part', { ...PART, part: 'tag' });
  expect(written.sort()).toEqual([
    'design-system.json',
    'src/components/tag/Tag.tsx',
    'src/tokens/tokens.css',
    'src/tokens/tokens.ts',
  ]);
  // a name put together in code, and its number as it was written
  expect(read(root, 'src/tokens/tokens.css')).toContain(
    '  /* prettier-ignore */\n  --line-thin: 0.30;\n}',
  );
  const record = JSON.parse(read(root, 'design-system.json'));
  expect(record.source.commit).toBe(version);
  expect(record.files['src/components/tag/Tag.tsx'].commit).toBe(
    git(presetRoot, 'rev-parse', 'HEAD').trim(),
  );
  expect(record.files['src/components/button/Button.tsx']).not.toHaveProperty('commit');
});

test('what the project has of its own stays, and the preview says where it differs', async () => {
  const { root, commit } = setUp({
    ...FRESH,
    'src/tokens/tokens.css': `:root { --color-ink: #00ff00; --raw-ink: #121212; }\n`,
    'src/components/button/Button.tsx': `export const Button = () => 'mine';\n`,
  });
  const { notes } = await commit('create_part', { ...PART, part: 'tag' });
  expect(read(root, 'src/components/button/Button.tsx')).toContain('mine');
  expect(read(root, 'src/components/button/Button.css')).toBe(SCAFFOLD_CSS);
  expect(has(root, 'src/lib/ui')).toBe(false);
  expect(said(notes)).toMatch(/files of button\..*src\/components\/button\/Button\.tsx/);
  const ui = await commit('create_part', { ...PART, part: 'lib/ui' });
  expect(said(ui.notes)).toContain("--color-ink (#00ff00; the preset's is #121212)");
  const css = read(root, 'src/tokens/tokens.css');
  expect(css.match(/--color-ink:/g)).toHaveLength(1);
  expect(css.match(/--raw-ink:/g)).toHaveLength(1);
  expect(css).toContain('--color-line: var(--raw-ink);');
});

test('a part brings the pictures it names', async () => {
  const { commit } = setUp({ 'src/tokens/tokens.css': ':root {\n}\n' });
  const { written } = await commit('create_part', { ...PART, part: 'mark' });
  expect(written).toEqual([
    'src/components/mark/Mark.tsx',
    'public/images/brand/mark.png',
    'design-system.json',
  ]);
});

test('in a mapped project a part is named in its map, and several value files ask for one', async () => {
  const map = { tokens: { 'styles/a.css': 'a.css', 'styles/b.css': 'b.css' } };
  const {
    root,
    read: ask,
    preview,
    commit,
  } = setUp({
    'design-system.map.json': JSON.stringify(map),
    'styles/a.css': ':root { --a: 1px; }\n',
    'styles/b.css': ':root {\n  --b: 1px; /* b */\n}\n',
  });
  await expect(preview('create_part', PART)).rejects.toMatchObject({
    code: 'file_required',
    list: ['styles/a.css', 'styles/b.css'],
    next: ['create_part'],
  });
  await commit('create_part', { ...PART, file: 'styles/b.css' });
  expect(read(root, 'styles/b.css')).toContain('--b: 1px; /* b */\n  --raw-ink: #121212;\n');
  expect(JSON.parse(read(root, 'design-system.map.json'))).toEqual({
    ...map,
    components: { 'src/components/button': 'button' },
    lib: { 'src/lib/ui': 'ui', 'src/lib/catalog/markup.ts': 'catalog/markup.ts' },
    fonts: { 'public/fonts': '.' },
  });
  expect((await ask('list_parts')).map((part) => part.id)).toEqual([
    'button',
    'lib/catalog',
    'lib/ui',
  ]);
});

test('the whole preset replaces the placeholders and keeps what the project made', async () => {
  const own = `export const Tag = () => 'mine';\n`;
  const {
    root,
    presetRoot,
    version,
    read: ask,
    commit,
  } = setUp({
    ...FRESH,
    'src/components/tag/Tag.tsx': own,
  });
  const { notes } = await commit('create_design_system', { preset: 'small' });
  for (const file of ['src/tokens/tokens.css', 'src/tokens/ui/dark.css', 'src/lib/ui/ui.css'])
    expect(read(root, file)).toBe(read(presetRoot, file));
  expect(has(root, 'src/components/button/Button.css')).toBe(false);
  expect(has(root, 'src/pages/Own.tsx')).toBe(false);
  expect(read(root, 'src/components/tag/Tag.tsx')).toBe(own);
  expect(said(notes)).toContain('src/components/tag/Tag.tsx');
  const record = JSON.parse(read(root, 'design-system.json'));
  expect(record.source).toEqual({ commit: version });
  expect(record.files).not.toHaveProperty(['src/components/tag/Tag.tsx']);
  expect(await ask('get_project')).toMatchObject({
    design_system: true,
    preset: { id: 'small' },
  });
});

test('a preset goes into a folder with no layout, and one taken as it stood is marked', async () => {
  const { root, presetRoot, commit } = setUp({ 'README.md': 'a site\n' });
  write(presetRoot, { 'src/lib/ui/cx.ts': 'changed\n' });
  await commit('create_design_system', { preset: 'small' });
  expect(read(root, 'src/lib/ui/cx.ts')).toBe('changed\n');
  expect(JSON.parse(read(root, 'design-system.json')).source.uncommitted).toBe(true);
});

const VITE = { 'package.json': '{ "devDependencies": { "vite": "8.0.0" } }\n' };
const IMPORT = `@import '/fonts/fonts.css';`;

test('in a Vite project a part brings the line that loads its fonts, once', async () => {
  const { root, commit } = setUp({ ...FRESH, ...VITE });
  await commit('create_design_system', {});
  const { notes } = await commit('create_part', PART);
  expect(notes.map((note) => note.code)).toEqual(['comes_with']);
  const css = read(root, 'src/tokens/tokens.css');
  expect(css).toMatch(/^\/\*[^\n]*\*\/\n@import '\/fonts\/fonts\.css';\n\n:root \{/);
  await commit('create_part', { ...PART, part: 'tag' });
  expect(read(root, 'src/tokens/tokens.css').split(IMPORT)).toHaveLength(2);
});

test('fonts a page loads already are not loaded twice', async () => {
  const { root, commit } = setUp({
    ...VITE,
    'src/tokens/tokens.css': ':root {\n}\n',
    'index.html': '<link rel="stylesheet" href="/fonts/fonts.css" />\n',
  });
  const { notes } = await commit('create_part', PART);
  expect(read(root, 'src/tokens/tokens.css')).not.toContain('@import');
  expect(notes.map((note) => note.code)).toEqual(['comes_with']);
});

test('the import stands before every rule, whatever the file begins with', () => {
  const css = (text: string): string => withImport(text, '/fonts/fonts.css');
  expect(css(':root {}\n')).toBe(`${IMPORT}\n\n:root {}\n`);
  expect(css("@charset 'utf-8';\n/* a */\n\n:root {}\n")).toBe(
    `@charset 'utf-8';\n/* a */\n${IMPORT}\n\n:root {}\n`,
  );
  expect(css("/* a */\r\n@import './b.css';\r\n")).toBe(
    `/* a */\r\n${IMPORT}\r\n@import './b.css';\r\n`,
  );
});

test('files taken from another version are told apart from those the project changed', async () => {
  const { root, presetRoot, commit } = setUp();
  await commit('create_design_system', {});
  await commit('create_part', PART);
  write(presetRoot, {
    'src/lib/ui/cx.ts': 'newer\n',
    'src/lib/ui/ui.css': '.newer { color: red }\n',
  });
  write(root, { 'src/lib/ui/ui.css': '/* by hand */\n' });
  fs.rmSync(path.join(root, 'src/components/button'), { recursive: true });
  const { notes } = await commit('create_part', PART);
  expect(notes.map(({ code, list }) => [code, list])).toEqual([
    ['kept', ['src/lib/ui/ui.css']],
    ['other_version', ['src/lib/ui/cx.ts']],
  ]);
  expect(read(root, 'src/lib/ui/cx.ts')).not.toBe('newer\n');
});
