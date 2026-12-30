import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import type { Part } from '../../contracts/operations.ts';
import { readImports } from '../src/project/imports.ts';
import { detectLayout } from '../src/project/layout.ts';
import { changedWith, readValueFiles, readValues } from '../src/project/values.ts';
import { codeOf, git, linked, makeProject, PLACEHOLDER, WEB, write } from './fixture.ts';

const byId = (parts: Part[]) => Object.fromEntries(parts.map((part) => [part.id, part]));

test('the web template: its values, by group, with references, themes and places', async () => {
  const { root, read } = linked(WEB);
  expect(await read('get_project')).toMatchObject({ layout: 'web', design_system: true });
  const values = await read('list_values');
  const value = (name: string) => values.find((v) => v.name === name)!;
  expect(values.map((v) => [v.name, v.group])).toEqual([
    ['--color-accent', 'color'],
    ['--color-focus', 'color'],
    ['--color-veil', 'color'],
    ['--type-body-font-family', 'type'],
    ['--type-body-font-size', 'type'],
    ['--space-8', 'space'],
    ['--size-control', 'space'],
    ['--motion-fast', 'other'],
  ]);
  expect(value('--color-accent')).toMatchObject({
    value: '#d0664a',
    file: 'src/tokens/tokens.css',
    line: 3,
    themes: { dark: { value: '#e48a6c', line: 14 } },
  });
  expect(value('--color-veil')).toMatchObject({
    refs: ['--color-focus'],
    resolved: 'color-mix(in srgb, #d0664a 20%, transparent)',
  });
  const all = readValues(readValueFiles(detectLayout(root)));
  expect(changedWith(all, ['--color-accent'])).toEqual(['--color-focus', '--color-veil']);
});

test('the web template: its parts, what they use and who uses them', async () => {
  const { read } = linked({
    ...WEB,
    'design-system.json': JSON.stringify({
      files: { 'src/lib/ui/ui.css': {}, 'src/lib/a.ts': {} },
    }),
    'src/lib/ui/ui.css': '.x { gap: var(--space-8) }',
    'src/lib/helper/own.ts': 'export {}',
  });
  const parts = byId(await read('list_parts'));
  expect(Object.keys(parts)).toEqual(['button', 'card', 'lib/ui']);
  expect(parts.button).toMatchObject({
    path: 'src/components/button',
    values: ['--color-focus', '--space-8'],
    used_by: ['src/components/card/Card.tsx'],
  });
  expect(parts.card!.used_by).toEqual(['src/pages/Home.tsx']);
  expect(parts['lib/ui']).toMatchObject({ values: ['--space-8'], used_by: [] });
});

test('a use is found however it is written', async () => {
  const uses: Record<string, string> = {
    'src/a.ts': `export * from './components/button/index.js';`,
    'src/b.ts': `const x = () => import('./components/button/Button');`,
    'src/c.ts': `const all = import.meta.glob('./components/*/*.tsx');`,
    'src/d.css': `@import url("./components/button/Button.css");`,
    'src/e.ts': `import { Button } from '~parts/button/Button';`, // a short name only the bundler knows
    'page.html': `<script type="module" src="/src/components/button/Button.tsx"></script>`,
  };
  const { read } = linked({
    ...WEB,
    'src/components/button/index.ts': `export * from './Button';`,
    ...uses,
    'src/none.ts': `import React from 'react'; import './components/other/Button';`,
  });
  const { button } = byId(await read('list_parts'));
  expect(button!.used_by).toEqual([...Object.keys(uses), 'src/components/card/Card.tsx'].sort());
});

test('built addresses use the longest matching tail, with every match in doubt', async () => {
  const files = {
    'design-system.map.json': JSON.stringify({ lib: { 'src/lib': '.' } }),
    'src/lib/cards/base.css': '',
    'src/lib/tags/base.css': '',
    'src/lib/icons/font.css': '',
    'src/page/index.html': '<link href="../built/lib/cards/base.css?v=1">',
    'src/page/theme.css': '@import "/assets/css/base.css#main";',
    'scripts/build.ts': "copy('font.css'); copy('src/lib/tags/base.css');",
  };
  const { root, read } = linked(files);
  const parts = byId(await read('list_parts'));
  expect(parts['lib/cards']!.used_by).toEqual(['src/page/index.html', 'src/page/theme.css']);
  expect(parts['lib/tags']!.used_by).toEqual(['scripts/build.ts', 'src/page/theme.css']);
  expect(parts['lib/icons']!.used_by).toEqual(['scripts/build.ts']);
  const sure = readImports(root, Object.keys(files), { sure: true });
  for (const file of ['src/page/index.html', 'src/page/theme.css', 'scripts/build.ts'])
    expect(sure(file)).toEqual([]);
});

test('a mapped project: its own places, one part per destination folder', async () => {
  const { read } = linked({
    'design-system.map.json': JSON.stringify({
      tokens: { styles: '.' },
      components: { 'ui/button.tsx': 'button/Button.tsx', 'css/button.css': 'button/Button.css' },
      lib: { parts: '.', 'kit/x.ts': 'x.ts', 'kit/x.css': 'x.css' },
    }),
    'styles/a-theme.css': `:root { --color-a: blue }`,
    'styles/main.css': `@import './a-theme.css';\n@import '../base.css';\n:root { --color-a: red; }`,
    'base.css': `:root { --layout-type-title: 40px; }`,
    'ui/button.tsx': '',
    'css/button.css': '.b { color: var(--color-a) }',
    'parts/nav/nav.ts': '',
    'kit/x.ts': '',
    'kit/x.css': '',
  });
  const project = await read('get_project');
  expect(project.layout).toBe('mapped');
  expect(project.value_files).toEqual(['styles/a-theme.css', 'base.css', 'styles/main.css']);
  expect((await read('list_values')).map((v) => [v.name, v.group, v.value])).toEqual([
    ['--color-a', 'color', 'red'],
    ['--layout-type-title', 'type', '40px'],
  ]);
  const parts = byId(await read('list_parts'));
  expect(Object.keys(parts)).toEqual(['button', 'lib/nav', 'lib/x']);
  expect(parts.button).toMatchObject({
    files: ['css/button.css', 'ui/button.tsx'],
    values: ['--color-a'],
  });
  expect(parts['lib/x']!.files).toEqual(['kit/x.css', 'kit/x.ts']);
});

test('placeholders are no design system, and neither is a project without a layout', async () => {
  const web = linked({ 'src/tokens/tokens.css': PLACEHOLDER });
  expect(await web.read('get_project')).toMatchObject({ layout: 'web', design_system: false });
  const none = linked({ 'index.html': '' });
  expect(await none.read('get_project')).toMatchObject({ layout: 'none', design_system: false });
});

test('a file that cannot be read is named with its line', async () => {
  const { root, read } = linked({
    ...WEB,
    'design-system.map.json': '{\n  "tokens": {\n    oops\n}',
  });
  await expect(read('get_project')).rejects.toThrow(/^design-system\.map\.json:3 /);
  for (const map of ['{"tokens": {"../x": "."}}', '{"tokens": {"C:/x": "."}}', '{"others": {}}']) {
    write(root, { 'design-system.map.json': map });
    expect(await codeOf(() => read('get_project'))).toBe('unreadable_file');
  }
});

test('themes keep their selector where a short name would not tell them apart', async () => {
  const { read } = linked({
    'src/tokens/tokens.css': `:root { --a: 1; }
      [data-draw='dark'] { --a: 2; } [data-theme='dark'] { --a: 3; } [data-theme='sea'] { --a: 4; } .page { --b: 5; }`,
  });
  const [a, b] = await read('list_values');
  expect(Object.keys(a!.themes)).toEqual(["[data-draw='dark']", "[data-theme='dark']", 'sea']);
  expect(b).toMatchObject({ name: '--b', value: null, themes: { '.page': { value: '5' } } });
});

test('a file git ignores uses nothing, and one not yet added does', async () => {
  const { root, read } = linked({ ...WEB, '.gitignore': 'out/\n' });
  write(root, {
    'out/a.ts': `import '../src/components/card/Card';`,
    'src/new.ts': `import './components/card/Card';`,
  });
  git(root, 'status');
  const { card } = byId(await read('list_parts'));
  expect(card!.used_by).toEqual(['src/new.ts', 'src/pages/Home.tsx']);
});

/** A stylesheet in a folder beside the project; gives its whole path. */
function beside(root: string): string {
  const away = path.join(path.dirname(root), 'away');
  write(away, { 'away.css': ':root { --away: 1px; }' });
  return `${away.replaceAll('\\', '/')}/away.css`;
}

test('an import is read only inside the project, however its path is written', async () => {
  const { root, read } = linked({ 'src/tokens/tokens.css': ':root { --here: 1px; }' });
  const whole = beside(root);
  const ways = ['../../../away/away.css', '..\\..\\..\\away\\away.css', `../../${whole}`];
  for (const to of ways) {
    write(root, { 'src/tokens/tokens.css': `@import "${to}";\n:root { --here: 1px; }` });
    if (to.includes('//')) {
      // without a drive's letter this is a path below the root, and no file is there
      expect(await codeOf(() => read('list_values'))).toBe('unreadable_file');
      continue;
    }
    expect((await read('list_values')).map((v) => v.name)).toEqual(['--here']);
    expect((await read('get_project')).value_files).toEqual(['src/tokens/tokens.css']);
  }
});

test('a file the record tells of is looked for only inside the project', async () => {
  const { root, read } = linked(WEB);
  const whole = beside(root);
  const files = {
    'src/lib/..\\..\\..\\away/away.css': {},
    'src/lib/../../../away/away.css': {},
    [`src/lib/../../${whole}`]: {},
    [whole]: {},
  };
  write(root, { 'design-system.json': JSON.stringify({ files }) });
  expect(Object.keys(byId(await read('list_parts')))).toEqual(['button', 'card']);
});

test('values that use each other many times over stay short', async () => {
  const value = (at: number): string =>
    at ? `--v${at}: var(--v${at - 1}) var(--v${at - 1});` : '--v0: 1px;';
  const twice = Array.from({ length: 19 }, (_, at) => value(at)).join('\n');
  const long = `url("data:,${'x'.repeat(60_000)}")`;
  const { read } = linked({
    'src/tokens/tokens.css': `:root {\n${twice}\n--long: ${long};\n--uses: var(--long);\n}`,
  });
  const values = Object.fromEntries((await read('list_values')).map((v) => [v.name, v]));
  expect(values['--v3']!.resolved).toBe(Array(8).fill('1px').join(' '));
  expect(values['--v18']!.resolved).toBe('var(--v17) var(--v17)');
  expect(values['--uses']!.resolved).toBe(long);
  const all = Object.values(values).filter((v) => v.name.startsWith('--v'));
  expect(all.map((v) => v.resolved).join('').length).toBeLessThan(100_000);
});

// Each length is past where a reading that goes one call deeper at every step ends, on both servers: 3,100 to 4,000
// files, 4,000 to 6,000 values, 4,300 to 6,000 fallbacks. The files take nearly all of the test's time.
test('long chains of values and of imports are read to their end', async () => {
  const many = Array.from({ length: 6000 }, (_, at) => at);
  const chain = many.map((at) => `--v${at}: ${at ? `var(--v${at - 1})` : '1px'};`).join('\n');
  const nested = `${'var(--none, '.repeat(8000)}1px${')'.repeat(8000)}`;
  const { root, read } = linked({
    'src/tokens/tokens.css': `:root {\n${chain}\n--nested: ${nested};\n}`,
  });
  const values = await read('list_values');
  const resolved = (name: string) => values.find((v) => v.name === name)!.resolved;
  expect(values).toHaveLength(6001);
  expect(resolved('--v50')).toBe('1px');
  expect(resolved('--v5999')).toBe('var(--v5998)');
  expect(resolved('--nested')).toBe(nested);

  fs.mkdirSync(path.join(root, 'src/tokens/all'));
  const files = many.slice(0, 4500);
  await Promise.all(
    files.map((at) =>
      fs.promises.writeFile(
        path.join(root, `src/tokens/all/${at}.css`),
        at < files.length - 1 ? `@import './${at + 1}.css';` : ':root { --last: 1px; }',
      ),
    ),
  );
  write(root, { 'src/tokens/tokens.css': `@import './all/0.css';` });
  expect((await read('list_values')).map((v) => v.name)).toEqual(['--last']);
});

/** `:root` with these values, in their order. */
const cssOf = (values: [name: string, value: string][]): string =>
  `:root {\n${values.map(([name, value]) => `  ${name}: ${value};`).join('\n')}\n}\n`;
const refTo = (name: string): string => `var(${name})`;

test('the references followed for a whole project have a limit', async () => {
  const each = Array.from({ length: 1000 }, (_, at) => `--a${at}`);
  const users = Array.from({ length: 10_000 }, (_, at) => `--u${at}`);
  const { read, preview } = linked({
    'src/tokens/tokens.css': cssOf([
      ...each.map((name): [string, string] => [name, '1px']),
      ['--all', each.map(refTo).join(' ')],
      ...users.map((name): [string, string] => [name, refTo('--all')]),
      ['--last', '2px'],
    ]),
  });
  const values = await read('list_values');
  const resolved = new Map(values.map((value) => [value.name, value.resolved]));
  const whole = Array(1000).fill('1px').join(' ');
  // each one shown followed to the end took 1,001 references
  const followed = users.filter((name) => resolved.get(name) === whole);
  expect(followed).toEqual(users.slice(0, followed.length));
  expect(followed.length).toBeGreaterThan(900);
  expect(followed.length * 1001).toBeLessThan(1_000_000);
  expect(resolved.get('--u9999')).toBe('var(--all)');
  expect(resolved.get('--last')).toBe('2px');

  const { also } = await preview('update_value', { changes: [{ name: '--a0', value: '3px' }] });
  expect(also!.values).toEqual(['--all', ...users]);
});

test('a long reference counts for more, in any language', async () => {
  const users = Array.from({ length: 1000 }, (_, at) => `--u${at}`);
  const followedWith = async (letter: string): Promise<string[]> => {
    const long = `${'var(--none, '.repeat(90)}var(--a, ${letter.repeat(20_000)})${')'.repeat(90)}`;
    const { read } = linked({
      'src/tokens/tokens.css': cssOf([
        ['--a', '1px'],
        ['--b', long],
        ...users.map((name): [string, string] => [name, refTo('--b')]),
      ]),
    });
    const values = new Map((await read('list_values')).map((value) => [value.name, value]));
    expect(values.get('--b')!.resolved).toBe('1px');
    expect(values.get('--u999')!.resolved).toBe('var(--b)');
    return users.filter((name) => values.get(name)!.resolved === '1px');
  };
  const followed = await followedWith('x');
  // 91 references of 20,000 characters and more in each
  expect(followed.length).toBeGreaterThan(50);
  expect(followed.length * 91 * 100).toBeLessThan(1_000_000);
  // a letter that takes more bytes counts as one too
  expect(await followedWith('한')).toEqual(followed);

  // a long value without references, taken in twice and then left as written, counts by its length
  const short = Array.from({ length: 1100 }, (_, at) => `--s${at}`);
  const followedBeside = async (letter: string): Promise<string[]> => {
    const { read } = linked({
      'src/tokens/tokens.css': cssOf([
        ['--a', '1px'],
        ['--b', letter.repeat(100_000)],
        ...short.flatMap((name, at): [string, string][] => [
          [`--u${at}`, 'var(--b) var(--b)'],
          [name, refTo('--a')],
        ]),
      ]),
    });
    const values = new Map((await read('list_values')).map((value) => [value.name, value]));
    expect(values.get('--u0')!.resolved).toBe('var(--b) var(--b)');
    return short.filter((name) => values.get(name)!.resolved === '1px');
  };
  const beside = await followedBeside('x');
  expect(beside).toEqual(short.slice(0, beside.length));
  expect(beside.length).toBeGreaterThan(900);
  expect(beside.length * 1000).toBeLessThan(1_000_000);
  expect(await followedBeside('한')).toEqual(beside);
});

test('what changes with a value is found by reading each value once', async () => {
  const names = Array.from({ length: 3000 }, (_, at) => `--v${at}`);
  const { root, preview } = linked({
    'src/tokens/tokens.css': cssOf(
      names.map((name, at) => [name, at < 2999 ? refTo(names[at + 1]!) : '1px']),
    ),
  });
  const others = names.slice(0, -1).reverse();
  const { also } = await preview('update_value', { changes: [{ name: '--v2999', value: '2px' }] });
  expect(also!.values).toEqual(others);

  let reads = 0;
  const counted = readValues(readValueFiles(detectLayout(root))).map((value) => ({
    ...value,
    get atRoot() {
      reads += 1;
      return value.atRoot;
    },
  }));
  expect(changedWith(counted, ['--v2999'])).toEqual(others);
  expect(reads).toBe(names.length);
});

test('what changes with a value is listed in the order of the files, round by round', async () => {
  const { preview } = linked({
    'src/tokens/tokens.css': cssOf([
      ['--far', refTo('--late')],
      ['--early', refTo('--a')],
      ['--a', '1px'],
      ['--late', refTo('--after')],
      ['--after', refTo('--early')],
      ['--end', `${refTo('--late')} ${refTo('--a')}`],
    ]),
  });
  const { also } = await preview('update_value', { changes: [{ name: '--a', value: '2px' }] });
  expect(also!.values).toEqual(['--early', '--after', '--end', '--late', '--far']);
});

test('a reference may lead far, and not back to itself', async () => {
  const names = Array.from({ length: 300 }, (_, at) => `--v${at}`);
  const { preview } = linked({
    'src/tokens/tokens.css': cssOf([
      ...names.map((name, at): [string, string] => [name, at ? refTo(names[at - 1]!) : '1px']),
      ['--w', '1px'],
    ]),
  });
  const change = (name: string, value: string) =>
    preview('update_value', { changes: [{ name, value }] });
  expect((await change('--w', 'var(--v299)')).also!.values).toEqual([]);
  await expect(change('--v0', 'var(--v299)')).rejects.toMatchObject({ reason: 'refers_to_itself' });
  await expect(change('--v0', 'var(--v9)')).rejects.toMatchObject({ reason: 'refers_to_itself' });
});
