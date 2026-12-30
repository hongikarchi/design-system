import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { API_PATH, type Note } from '../../contracts/operations.ts';
import { git, read, write, codeOf, type Files } from './fixture.ts';
import { FRESH, PRESET, setUp } from './preset-fixture.ts';

/** The preset's next version: the repository of the preset moves on by one commit. */
function release(root: string, files: Files, gone: string[] = []): string {
  write(root, files);
  for (const file of gone) fs.rmSync(path.join(root, file), { recursive: true });
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'next');
  return git(root, 'rev-parse', 'HEAD').trim();
}
const sha = (text: string | Buffer): string => createHash('sha256').update(text).digest('hex');
const has = (root: string, file: string): boolean => fs.existsSync(path.join(root, file));
const told = (notes: Note[]) => Object.fromEntries(notes.map(({ code, list }) => [code, list]));
const UPDATE = { preset: 'office' };
const VALUES = 'src/tokens/ui/values.css';
const next = (changes: [string, string][]): string =>
  changes.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(from);
    return text.replace(from, to);
  }, PRESET[VALUES] as string);

/** A project that took the whole preset. */
async function whole(files: Files = {}) {
  const all = setUp({ ...FRESH, ...files });
  await all.commit('create_design_system', UPDATE);
  return all;
}

test('a mapped selection follows only the files it takes and their actual dependencies across updates', async () => {
  const sheet = 'src/lib/ui/ui.css';
  const own = 'src/lib/ui/cx.ts';
  const base = 'src/lib/ui/base.css';
  const icon = 'public/images/brand/new.png';
  const bundle = 'public/lib/site.js';
  const map = JSON.parse(PRESET['design-system.map.json'] as string);
  map.public = { 'public/lib': 'lib' };
  const mark = 'public/images/brand/mark.png';
  const preset: Files = {
    ...PRESET,
    [sheet]: '.x { margin: var(--host); }',
    'src/tokens/ui/unused.css': ':root { --host: 3px; --own: 0; }',
    [bundle]: 'old',
    'public/lib/other.js': 'unused',
    'design-system.map.json': JSON.stringify(map),
  };
  const files = [sheet, own, VALUES, bundle, mark];
  const selection = {
    tokens: { [VALUES]: 'ui/values.css' },
    lib: { [sheet]: 'ui/ui.css', [own]: 'ui/cx.ts' },
    public: { [bundle]: 'lib/site.js' },
    images: map.images,
  };
  const {
    root,
    presetRoot,
    version,
    read: ask,
    commit,
  } = setUp(
    {
      ...Object.fromEntries(files.map((file) => [file, preset[file]!])),
      'design-system.map.json': JSON.stringify({
        tokens: { 'src/tokens/ui': 'ui', 'src/theme.css': 'theme.css' },
        lib: { 'src/lib/ui': 'ui' },
        public: map.public,
        images: map.images,
      }),
      'src/theme.css': ':root { --mine: 1; }',
      'src/page/index.html': '<link href="../built/ui/ui.css">',
    },
    preset,
  );
  write(root, {
    [own]: 'my helper',
    'design-system.json': JSON.stringify({
      version: 1,
      source: { commit: version },
      map: selection,
      files: Object.fromEntries(
        files.map((file) => [file, { from: file, sha256: sha(preset[file]!) }]),
      ),
    }),
  });
  release(presetRoot, {
    [sheet]: "@import './base.css'; .x { margin: var(--host); --own: 1; }",
    [base]: ".x { background: url('/images/brand/new.png'); }",
    [icon]: Buffer.from([1, 2]),
    'public/images/brand/unused.png': Buffer.from([3]),
    [own]: "import './other';",
    'src/lib/ui/other.ts': 'unneeded',
    [bundle]: 'updated',
    [VALUES]: next([['#121212', '#010101']]),
  });
  expect((await ask('get_project')).preset).toMatchObject({ id: 'office', update: true });
  const { written, notes, kept } = await commit('update_design_system', UPDATE);
  expect(written.sort()).toEqual([sheet, base, icon, bundle, VALUES, 'design-system.json'].sort());
  expect(told(notes).needed_files).toEqual([`${base} (${sheet})`, `${icon} (${base})`]);
  expect(kept?.map((file) => file.path)).toEqual([own]);
  expect(read(root, own)).toBe('my helper');
  const record = JSON.parse(read(root, 'design-system.json'));
  expect(record.map.lib).toEqual({ ...selection.lib, [base]: 'ui/base.css' });
  expect(record.map.tokens).toEqual(selection.tokens);
  expect(record.map.public).toEqual(selection.public);
  expect(Object.keys(record.files).sort()).toEqual([...files, base, icon].sort());
  expect((await ask('get_project')).preset).toMatchObject({ update: false });
  release(presetRoot, { 'src/lib/ui/later.css': '.unused {}', [bundle]: 'again' });
  expect((await commit('update_design_system', UPDATE)).written.sort()).toEqual([
    'design-system.json',
    bundle,
  ]);
});

test('a whole folder still receives a new file even when no other content changed', async () => {
  const { presetRoot, read: ask, commit } = await whole();
  const added = 'src/lib/ui/added.css';
  release(presetRoot, { [added]: '.new {}' });
  expect((await ask('get_project')).preset).toMatchObject({ update: true });
  expect((await commit('update_design_system', UPDATE)).written.sort()).toEqual([
    'design-system.json',
    added,
  ]);
});

test('every file the project left as it was moves to the new version together', async () => {
  const { root, presetRoot, version, read: ask, commit } = await whole();
  expect(await ask('get_project')).toMatchObject({
    preset: { id: 'office', version, update: false },
  });
  const now = release(presetRoot, {
    [VALUES]: next([
      ['#121212', '#0a0a0a'],
      ['  --color-unused', '  --space-new: 4px;\n  --color-unused'],
    ]),
    'src/lib/ui/ui.css': '.ui-button { margin: var(--space-new); }\n',
    'src/lib/ui/added.ts': 'export const added = 1;\n',
    'src/components/button/Button.tsx': `import '../../lib/ui/ui.css';\nexport const Button = () => null;\n`,
  });
  expect(await ask('get_project')).toMatchObject({
    preset: { id: 'office', version, update: true },
  });
  const { written, notes, kept } = await commit('update_design_system', UPDATE);
  expect(written.sort()).toEqual([
    'design-system.json',
    'src/components/button/Button.tsx',
    'src/lib/ui/added.ts',
    'src/lib/ui/ui.css',
    'src/tokens/tokens.ts',
    VALUES,
  ]);
  expect([notes, kept]).toEqual([[], []]);
  for (const file of [VALUES, 'src/lib/ui/ui.css', 'src/components/button/Button.tsx'])
    expect(read(root, file)).toBe(read(presetRoot, file));
  const record = JSON.parse(read(root, 'design-system.json'));
  expect(record.source).toEqual({ commit: now, preset: 'office' });
  expect(Object.values<object>(record.files).some((file) => 'commit' in file)).toBe(false);
  expect(await ask('get_project')).toMatchObject({ preset: { version: now, update: false } });
  expect((await commit('update_design_system', UPDATE)).written).toEqual([]);
});

test('a file the project changed stays, and the preview shows what the preset has instead', async () => {
  const { root, id, presetRoot, version, read: ask, call, commit } = await whole();
  const mine = `export const cx = (name: string): string => 'mine ' + name;\n`;
  write(root, {
    'src/lib/ui/cx.ts': mine,
    'src/components/tag/Tag.tsx': 'export const Tag = 1;\n',
  });
  release(presetRoot, { 'src/lib/ui/cx.ts': 'the next one\n', 'src/lib/ui/ui.css': '.next {}\n' });
  const { written, notes, kept, preview } = await commit('update_design_system', UPDATE);
  expect(written.sort()).toEqual(['design-system.json', 'src/lib/ui/ui.css']);
  expect(read(root, 'src/lib/ui/cx.ts')).toBe(mine);
  // Tag.tsx is the project's too, but the preset did not change it: there is nothing to tell
  expect(told(notes)).toEqual({ kept: ['src/lib/ui/cx.ts'] });
  expect(kept!.map((file) => file.path)).toEqual(['src/lib/ui/cx.ts']);
  expect(kept![0]!.lines.filter((line) => line.kind !== 'gap').map((line) => line.text)).toEqual([
    mine.trimEnd(),
    'the next one',
  ]);
  const page = await call('get_preview', { project: id, preview, path: 'src/lib/ui/cx.ts' });
  expect(page.lines).toEqual(kept![0]!.lines);
  // its record stays at the version it was taken at, so that the next update knows it as changed again
  const record = JSON.parse(read(root, 'design-system.json'));
  expect(record.files['src/lib/ui/cx.ts'].commit).toBe(version);
  expect(await ask('get_project')).toMatchObject({ preset: { update: false } });
});

test('values the project re-pointed stay in the new version of their file', async () => {
  const { root, presetRoot, commit } = await whole();
  await commit('update_value', {
    changes: [
      { name: '--raw-ink', value: '#2f5aa8' },
      { name: '--color-ink', value: 'var(--raw-ink)', theme: 'dark' },
    ],
  });
  write(root, {
    [VALUES]: read(root, VALUES).replace('  --raw-paper', '  --color-own: #010203;\n  --raw-paper'),
  });
  release(presetRoot, {
    [VALUES]: next([
      ['#121212', '#0a0a0a'],
      ['#fafaf8', '#ffffff'],
      ['  --color-unused', '  --space-new: 4px;\n  --color-unused'],
    ]),
  });
  const { notes } = await commit('update_design_system', UPDATE);
  const css = read(root, VALUES);
  expect(css).toContain('--raw-ink: #2f5aa8;');
  expect(css).toContain('--raw-paper: #ffffff;');
  expect(css).toContain('--space-new: 4px;');
  expect(css).toContain('--color-own: #010203;');
  expect(read(root, 'src/tokens/ui/dark.css')).toContain('--color-ink: var(--raw-ink);');
  expect(told(notes)).toEqual({ kept: ['--raw-ink'] });
  expect(notes[0]!.message).toContain("--raw-ink (#2f5aa8; the preset's is now #0a0a0a)");
  // and through the next version as well
  release(presetRoot, {
    [VALUES]: next([
      ['#121212', '#0a0a0a'],
      ['#fafaf8', '#eeeeee'],
    ]),
  });
  await commit('update_design_system', UPDATE);
  expect(read(root, VALUES)).toContain('--raw-ink: #2f5aa8;');
  expect(read(root, VALUES)).toContain('--raw-paper: #eeeeee;');
});

test('the preview names deleted values that return, apart from new and dropped values', async () => {
  const { root, presetRoot, commit, preview } = await whole();
  await commit('delete_value', { name: '--color-unused' });
  const dark = 'src/tokens/ui/dark.css';
  write(root, {
    [VALUES]: read(root, VALUES).replace('  --line-thin: 0.30;\n', ''),
    [dark]: read(root, dark).replace('  --color-ink: var(--raw-paper);\n', ''),
  });
  release(presetRoot, {
    [VALUES]: next([
      ['  --line-thin: 0.30;', '  --space-new: 4px;'],
      ['#ff0000', '#0000ff'],
    ]),
  });
  const { notes } = await preview('update_design_system', UPDATE);
  expect(told(notes).restored_values?.sort()).toEqual(['--color-ink', '--color-unused']);
  expect(read(root, VALUES)).not.toContain('--color-unused');
  await commit('update_design_system', UPDATE);
  expect(read(root, VALUES)).toContain('--color-unused: #0000ff;');
  expect(read(root, dark)).toContain('--color-ink: var(--raw-paper);');
});

test.each([
  "@import '/local.css';",
  '/* Keep this note. */',
  '@media print { :root { --color-ink: black; } }',
])('a project addition stays in its value file: %s', async (addition) => {
  const { root, presetRoot, commit, read: ask } = await whole();
  const mine = addition + '\n' + read(root, VALUES);
  write(root, { [VALUES]: mine });
  release(presetRoot, { [VALUES]: next([['#121212', '#000000']]) });
  const { notes } = await commit('update_design_system', UPDATE);
  expect(told(notes).kept).toEqual([VALUES]);
  expect(read(root, VALUES)).toBe(mine);
  expect((await ask('get_project')).preset).toMatchObject({ update: false });
});

test('a value file changed beyond its values stays whole, and the parts get the values they lack', async () => {
  const { root, presetRoot, commit } = await whole();
  const mine = read(root, VALUES) + '.own { color: red; }\n';
  write(root, { [VALUES]: mine });
  release(presetRoot, {
    [VALUES]: next([['  --color-unused', '  --space-new: 4px;\n  --color-unused']]),
    'src/lib/ui/ui.css': '.ui-button { margin: var(--space-new); }\n',
  });
  const { notes } = await commit('update_design_system', UPDATE);
  expect(read(root, VALUES)).toBe(mine);
  expect(told(notes)).toEqual({ kept: [VALUES] });
  expect(read(root, 'src/tokens/tokens.css')).toContain('--space-new: 4px;');
});

test('what the preset dropped goes, unless the project uses or changed it', async () => {
  const {
    root,
    presetRoot,
    read: ask,
    commit,
  } = await whole({
    'src/pages/Home.tsx': `import { Tag } from '../components/tag/Tag';\nexport const Home = () => <Tag style={{ color: 'var(--color-unused)' }} />;\n`,
  });
  write(root, { 'public/images/brand/mark.png': 'mine' });
  const map = JSON.parse(PRESET['design-system.map.json'] as string);
  delete map.components['src/components/tag'];
  delete map.components['src/components/mark'];
  delete map.images;
  release(
    presetRoot,
    {
      'design-system.map.json': JSON.stringify(map),
      [VALUES]: next([['  --color-unused: #ff0000;\n', '']]),
    },
    ['src/components/tag', 'src/components/mark', 'public/images'],
  );
  const { files, notes } = await commit('update_design_system', UPDATE);
  expect(files.filter((file) => file.change === 'deleted').map((file) => file.path)).toEqual([
    'src/components/mark/Mark.tsx',
  ]);
  expect(has(root, 'src/components/tag/Tag.tsx')).toBe(true);
  expect(read(root, 'public/images/brand/mark.png')).toBe('mine');
  expect(read(root, 'src/tokens/tokens.css')).toContain('--color-unused: #ff0000;');
  expect(told(notes)).toEqual({
    dropped: ['public/images/brand/mark.png', 'src/components/tag/Tag.tsx', '--color-unused'],
  });
  const record = JSON.parse(read(root, 'design-system.json'));
  expect(record.map.components).toEqual({
    'src/components/button': 'button',
    'src/components/tag': 'tag',
  });
  expect(await ask('get_project')).toMatchObject({ preset: { update: false } });
  // once nothing uses it any more, the next update takes it away
  write(root, { 'src/pages/Home.tsx': 'export const Home = () => null;\n' });
  await commit('update_design_system', UPDATE);
  expect(has(root, 'src/components/tag')).toBe(false);
});

test('a part the preset renamed comes under its new name', async () => {
  const { root, presetRoot, commit } = await whole();
  const map = JSON.parse(PRESET['design-system.map.json'] as string);
  delete map.components['src/components/mark'];
  map.components['src/components/brand-mark'] = 'brand-mark';
  release(
    presetRoot,
    {
      'design-system.map.json': JSON.stringify(map),
      'src/components/brand-mark/BrandMark.tsx': PRESET['src/components/mark/Mark.tsx']!,
      'src/components/brand-mark/BrandMark.css': '.mark {}\n',
    },
    ['src/components/mark'],
  );
  await commit('update_design_system', UPDATE);
  expect(has(root, 'src/components/mark')).toBe(false);
  expect(has(root, 'src/components/brand-mark/BrandMark.css')).toBe(true);
});

test('parts the project took out stay out, new ones are not pushed, and one that is needed comes', async () => {
  const { root, presetRoot, commit, preview } = await whole();
  await commit('delete_part', { part: 'mark' });
  fs.rmSync(path.join(root, 'src/components/tag'), { recursive: true });
  const map = JSON.parse(PRESET['design-system.map.json'] as string);
  map.components['src/components/chip'] = 'chip';
  map.components['src/components/dot'] = 'dot';
  release(presetRoot, {
    'design-system.map.json': JSON.stringify(map),
    'src/components/mark/Mark.tsx': 'newer\n',
    'src/components/tag/Tag.tsx': 'newer\n',
    'src/components/chip/Chip.tsx': `import '../../lib/ui/ui.css';\nexport const Chip = 1;\n`,
    'src/components/dot/Dot.tsx': 'export const Dot = 1;\n',
    'src/lib/ui/ui.css': '.next {}\n',
    'src/components/button/Button.tsx': `import '../dot/Dot';\nexport const Button = 1;\n`,
  });
  expect(await codeOf(() => preview('create_part', { ...UPDATE, part: 'chip' }))).toBe(
    'older_version',
  );
  const { notes } = await commit('update_design_system', UPDATE);
  expect(told(notes)).toEqual({ comes_with: ['dot'], removed: ['tag'], new_parts: ['chip'] });
  for (const gone of ['mark', 'tag', 'chip'])
    expect(has(root, `src/components/${gone}`)).toBe(false);
  expect(has(root, 'src/components/dot/Dot.tsx')).toBe(true);
  await commit('create_part', { ...UPDATE, part: 'chip' });
  expect(has(root, 'src/components/chip/Chip.tsx')).toBe(true);
});

test('a project that took single parts gets the new values too, but for those it changed', async () => {
  const { root, presetRoot, commit } = setUp();
  await commit('create_design_system', {});
  await commit('create_value', { name: '--color-mine', value: '#010203', group: 'color' });
  await commit('create_part', { ...UPDATE, part: 'button' });
  await commit('update_value', { changes: [{ name: '--raw-paper', value: '#333333' }] });
  release(presetRoot, {
    [VALUES]: next([
      ['#121212', '#0a0a0a'],
      ['#fafaf8', '#ffffff'],
      ['  --color-unused', '  --space-new: 4px;\n  --color-unused'],
    ]),
    'src/tokens/ui/dark.css': `:root[data-theme='dark'],\n:root[data-mode='dark'] {\n  --color-line: var(--raw-paper);\n}\n`,
    'src/lib/ui/ui.css': `${PRESET['src/lib/ui/ui.css'] as string}.x { margin: var(--space-new); }\n`,
  });
  const { notes } = await commit('update_design_system', UPDATE);
  const css = read(root, 'src/tokens/tokens.css');
  expect(css).toContain('--raw-ink: #0a0a0a;');
  expect(css).toContain('--raw-paper: #333333;');
  expect(css).toContain('--color-mine: #010203;');
  expect(css).toContain('--space-new: 4px;');
  const dark = css.slice(css.indexOf('[data-theme'));
  expect(dark).toContain('--color-line: var(--raw-paper);');
  expect(dark).not.toContain('--color-ink');
  expect(told(notes)).toEqual({ kept: ['--raw-paper'] });
  const mirror = read(root, 'src/tokens/tokens.ts');
  expect(mirror).toContain(`ink: '#0a0a0a'`);
  expect(mirror).toContain('new: 4');
});

test('a value is told that changes under a condition, or has no place in the mirror', async () => {
  const { root, presetRoot, commit } = setUp();
  await commit('create_design_system', {});
  await commit('create_part', { ...UPDATE, part: 'button' });
  write(root, { 'src/tokens/tokens.ts': `export const tokens = { space: 1 };\n` });
  const sheet = 'src/lib/ui/ui.css';
  const conditional = `:root {\n  --space-new: 4px;\n  --line-new: 1px;\n}\n@media print {\n  :root {\n    --line-new: 2px;\n  }\n}\n`;
  release(presetRoot, {
    'src/tokens/ui/dark.css': conditional,
    [sheet]: `${PRESET[sheet] as string}.x { margin: var(--space-new) var(--line-new); }\n`,
  });
  const { notes } = await commit('update_design_system', UPDATE);
  expect(told(notes)).toMatchObject({ not_brought: ['--line-new'], css_only: ['--space-new'] });
});

test('an update writes all or nothing, and one broken off in the middle is finished by the next', async () => {
  const { root, presetRoot, version, preview, commit, call, id } = await whole();
  release(presetRoot, { 'src/lib/ui/ui.css': '.next {}\n', 'src/lib/ui/zz.ts': 'zz\n' });
  const { preview: first } = await preview('update_design_system', UPDATE);
  // a folder stands where a new file should go
  fs.mkdirSync(path.join(root, 'src/lib/ui/zz.ts/held'), { recursive: true });
  expect(
    await codeOf(() => call('update_design_system', { project: id, ...UPDATE, preview: first })),
  ).toBe('write_failed');
  expect(read(root, 'src/lib/ui/ui.css')).toBe(PRESET['src/lib/ui/ui.css']);
  expect(JSON.parse(read(root, 'design-system.json')).source.commit).toBe(version);
  fs.rmSync(path.join(root, 'src/lib/ui/zz.ts'), { recursive: true });
  write(root, { 'src/lib/ui/ui.css': '.next {}\n' });
  const { notes } = await commit('update_design_system', UPDATE);
  expect(notes).toEqual([]);
  expect(read(root, 'src/lib/ui/zz.ts')).toBe('zz\n');
});

test('without the old version at hand every value in doubt stays, and nothing breaks', async () => {
  const { root, presetRoot, commit } = await whole();
  await commit('update_value', { changes: [{ name: '--raw-ink', value: '#2f5aa8' }] });
  const record = JSON.parse(read(root, 'design-system.json'));
  record.source.commit = '0'.repeat(40);
  write(root, { 'design-system.json': JSON.stringify(record) });
  release(presetRoot, {
    [VALUES]: next([['#121212', '#0a0a0a']]),
    'src/lib/ui/ui.css': '.next {}\n',
  });
  const { notes } = await commit('update_design_system', UPDATE);
  expect(told(notes)).toEqual({ kept: [VALUES] });
  expect(read(root, VALUES)).toContain('--raw-ink: #2f5aa8;');
  expect(read(root, 'src/lib/ui/ui.css')).toBe('.next {}\n');
});

test('a project that took nothing from a preset is refused', async () => {
  const { preview, commit } = setUp();
  expect(await codeOf(() => preview('update_design_system', UPDATE))).toBe('no_layout');
  await commit('create_design_system', {});
  expect(await codeOf(() => preview('update_design_system', UPDATE))).toBe('not_from_preset');
});

test('new parts are told by name, before the update and in it, and only once', async () => {
  const { presetRoot, read: ask, commit } = await whole();
  const map = JSON.parse(PRESET['design-system.map.json'] as string);
  map.components['src/components/chip'] = 'chip';
  release(presetRoot, {
    'design-system.map.json': JSON.stringify(map),
    'src/components/chip/Chip.tsx': 'export const Chip = 1;\n',
    'src/lib/ui/ui.css': '.next {}\n',
  });
  expect(await ask('get_project')).toMatchObject({ preset: { update: true, new_parts: ['chip'] } });
  const { notes, written } = await commit('update_design_system', UPDATE);
  expect(told(notes)).toEqual({ new_parts: ['chip'] });
  expect(notes[0]!.message).toContain('create_part');
  expect(written.some((file) => file.includes('chip'))).toBe(false);
  expect(await ask('get_project')).toMatchObject({ preset: { update: false, new_parts: [] } });
});

test('lines that load the same fonts twice are named, with the one the update adds', async () => {
  const VITE = { 'package.json': '{ "devDependencies": { "vite": "8" } }\n' };
  const sheet = `@import '/fonts/fonts.css';\n${PRESET['src/tokens/tokens.css'] as string}`;
  const twice = async (files: Files) => {
    const { presetRoot, commit } = await whole({ ...VITE, ...files });
    release(presetRoot, { 'src/tokens/tokens.css': sheet });
    return told((await commit('update_design_system', UPDATE)).notes).fonts_twice;
  };
  const link = (href: string) => `<head>\n<link rel="stylesheet" href="${href}" />\n</head>\n`;
  const first = 'src/tokens/tokens.css:1';
  expect(await twice({ 'index.html': link('/fonts/fonts.css') })).toEqual(['index.html:2', first]);
  expect(
    await twice({
      'src/main.tsx': `import '@fontsource/inter/400.css';\nimport '@fontsource/inter/700.css';\n`,
    }),
  ).toEqual(['src/main.tsx:1', first]);
  expect(
    await twice({
      'index.html': link('https://fonts.googleapis.com/css2?family=Inter:wght@400;700'),
    }),
  ).toEqual(['index.html:2', first]);
  // another family, a comment, a word in a script: nothing is loaded twice
  expect(
    await twice({
      'index.html': `<!-- ${link('/fonts/fonts.css')} -->`,
      'src/main.tsx': `import '@fontsource/lora';\nconst path = 'fonts/fonts.css';\n`,
    }),
  ).toBeUndefined();
});

test('a stylesheet per family comes with an update, and a line taken out of fonts.css stays out', async () => {
  const VITE = { 'package.json': '{ "devDependencies": { "vite": "8" } }\n' };
  const link = '<link rel="stylesheet" href="/fonts/fonts.css" />\n';
  const FONTS = 'public/fonts/fonts.css';
  const face = (name: string) => `@font-face { font-family: '${name}'; src: url(a.woff2); }\n`;
  const one = { ...PRESET, [FONTS]: face('Inter Variable') + face('Lora') };
  delete (one as Files)['public/fonts/inter/inter.css'];
  const { root, presetRoot, commit } = setUp({ ...FRESH, ...VITE, 'index.html': link }, one);
  await commit('create_design_system', UPDATE);
  const all = `@import './inter/inter.css';\n@import './lora/lora.css';\n`;
  release(presetRoot, {
    [FONTS]: all,
    'public/fonts/inter/inter.css': face('Inter Variable'),
    'public/fonts/lora/lora.css': face('Lora'),
  });
  // nothing else loads them: no import is added to a value file, no note asks for a link
  const { notes, written } = await commit('update_design_system', UPDATE);
  expect(notes).toEqual([]);
  expect(written.sort()).toEqual([
    'design-system.json',
    FONTS,
    'public/fonts/inter/inter.css',
    'public/fonts/lora/lora.css',
  ]);
  expect(read(root, FONTS)).toBe(all);

  const less = `@import './inter/inter.css';\n`;
  write(root, { [FONTS]: less, 'src/main.ts': `import '@fontsource/lora';\n` });
  release(presetRoot, { 'src/lib/ui/ui.css': '.next {}\n' });
  // the family taken out is not loaded twice when the project brings its own
  expect((await commit('update_design_system', UPDATE)).notes).toEqual([]);
  expect(read(root, FONTS)).toBe(less);
  release(presetRoot, { [FONTS]: `/* next */\n${all}` });
  const { kept } = await commit('update_design_system', UPDATE);
  expect(kept!.map(({ path }) => path)).toEqual([FONTS]);
  expect(read(root, FONTS)).toBe(less);
});

test('two pages that each load the fonts are no fault', async () => {
  const link = '<link rel="stylesheet" href="/fonts/fonts.css" />\n';
  const { presetRoot, commit } = await whole({ 'index.html': link, 'deck.html': link });
  release(presetRoot, { 'src/lib/ui/ui.css': '.next {}\n' });
  expect((await commit('update_design_system', UPDATE)).notes).toEqual([]);
});

test('a value file an update left whole for want of the old version is offered again, and merged', async () => {
  const { root, presetRoot, version, read: ask, commit } = await whole();
  await commit('update_value', { changes: [{ name: '--raw-ink', value: '#2f5aa8' }] });
  const now = release(presetRoot, { [VALUES]: next([['#fafaf8', '#ffffff']]) });
  // as an installed program before 0.2.2 wrote it down
  const record = JSON.parse(read(root, 'design-system.json'));
  record.source.commit = now;
  record.files[VALUES].commit = version;
  write(root, { 'design-system.json': JSON.stringify(record) });
  expect(await ask('get_project')).toMatchObject({ preset: { version: now, update: true } });
  await commit('update_design_system', UPDATE);
  expect(read(root, VALUES)).toContain('--raw-ink: #2f5aa8;');
  expect(read(root, VALUES)).toContain('--raw-paper: #ffffff;');
  expect(await ask('get_project')).toMatchObject({ preset: { update: false } });
});

test('undo restores a preset update byte for byte and refuses intervening edits', async () => {
  const { root, presetRoot, commit, preview, call, id, start } = await whole();
  const gone = 'src/lib/ui/old.css';
  const added = 'src/lib/ui/new.css';
  const sheet = 'src/lib/ui/ui.css';
  const record = 'design-system.json';
  release(presetRoot, { [gone]: '.old {}' });
  await commit('update_design_system', UPDATE);
  const original = read(root, record);
  const before = read(root, sheet);
  release(presetRoot, { [sheet]: '.changed {}', [added]: '.new {}' }, [gone]);
  const { preview: writeId } = await commit('update_design_system', UPDATE);
  const input = { write: writeId };
  expect(has(root, gone)).toBe(false);
  expect(read(root, added)).toBe('.new {}');
  expect(read(root, sheet)).toBe('.changed {}');
  expect(read(root, record)).not.toBe(original);
  const page = `${(await start()).url}${API_PATH}/pages/${id}/${writeId}/before/${sheet}`;
  expect((await fetch(page)).ok).toBe(false);
  const undo = await preview('undo_write', input);
  expect(Object.fromEntries(undo.files.map((f) => [f.path, f.change]))).toEqual({
    [record]: 'changed',
    [sheet]: 'changed',
    [added]: 'deleted',
    [gone]: 'added',
  });
  write(root, { [added]: 'my edit' });
  expect(
    await codeOf(() => call('undo_write', { project: id, ...input, preview: undo.preview })),
  ).toBe('preview_stale');
  expect(await codeOf(() => preview('undo_write', input))).toBe('preview_stale');
  expect(read(root, added)).toBe('my edit');
  expect(read(root, sheet)).toBe('.changed {}');
  expect(has(root, gone)).toBe(false);
  write(root, { [added]: '.new {}', [gone]: 'recreated' });
  expect(await codeOf(() => preview('undo_write', input))).toBe('preview_stale');
  fs.unlinkSync(path.join(root, gone));
  await commit('undo_write', input);
  expect(read(root, record)).toBe(original);
  expect(read(root, sheet)).toBe(before);
  expect(read(root, gone)).toBe('.old {}');
  expect(has(root, added)).toBe(false);
  expect(await codeOf(() => preview('undo_write', input))).toBe('preview_unknown');
});

test.each(['.chip { gap: 1px; }', '.chip { gap: 2px; }'])(
  'a file the preset renamed in letter case only stays in the project: %s',
  async (now) => {
    const [old, renamed] = ['src/lib/ui/chip.css', 'src/lib/ui/Chip.css'];
    const files = { ...PRESET, [old]: '.chip { gap: 1px; }' };
    const { root, presetRoot, read: ask, commit } = setUp(FRESH, files);
    await commit('create_design_system', UPDATE);
    fs.rmSync(path.join(presetRoot, old));
    release(presetRoot, { [renamed]: now, 'src/lib/ui/cx.ts': 'export const cx = 1;\n' });
    await commit('update_design_system', UPDATE);
    expect(read(root, renamed)).toBe(now);
    const { files: recorded } = JSON.parse(read(root, 'design-system.json'));
    expect(recorded[renamed]).toEqual({ from: renamed, sha256: sha(now) });
    expect(recorded[old]).toBeUndefined();
    expect((await ask('get_project')).preset).toMatchObject({ update: false });
  },
);
