import { expect, test } from 'vitest';
import type { Part } from '../../contracts/operations.ts';
import { readImports } from '../src/project/imports.ts';
import { detectLayout } from '../src/project/layout.ts';
import { readParts } from '../src/project/parts.ts';
import { changedWith, readValueFiles, readValues } from '../src/project/values.ts';
import { codeOf, git, makeProject, PLACEHOLDER, WEB, write } from './fixture.ts';

const valuesOf = (root: string) => readValues(readValueFiles(detectLayout(root)));
const byId = (parts: Part[]) => Object.fromEntries(parts.map((part) => [part.id, part]));

test('the web template: its values, by group, with references, themes and places', () => {
  const root = makeProject(WEB);
  expect(detectLayout(root)).toMatchObject({ layout: 'web', designSystem: true });
  const values = valuesOf(root);
  const value = (name: string) => values.find((v) => v.name === name)!;
  expect(values.map((v) => [v.name, v.group])).toEqual([
    ['--color-accent', 'color'],
    ['--color-focus', 'color'],
    ['--color-veil', 'color'],
    ['--space-8', 'space'],
    ['--type-body-font-family', 'type'],
    ['--type-body-font-size', 'type'],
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
  expect(changedWith(values, ['--color-accent'])).toEqual(['--color-focus', '--color-veil']);
});

test('the web template: its parts, what they use and who uses them', async () => {
  const root = makeProject({
    ...WEB,
    'design-system.json': JSON.stringify({
      files: { 'src/lib/ui/ui.css': {}, 'src/lib/a.ts': {} },
    }),
    'src/lib/ui/ui.css': '.x { gap: var(--space-8) }',
    'src/lib/helper/own.ts': 'export {}',
  });
  const parts = byId(await readParts(detectLayout(root)));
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
  const root = makeProject({
    ...WEB,
    'src/components/button/index.ts': `export * from './Button';`,
    ...uses,
    'src/none.ts': `import React from 'react'; import './components/other/Button';`,
  });
  const { button } = byId(await readParts(detectLayout(root)));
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
  const root = makeProject(files);
  const parts = byId(await readParts(detectLayout(root)));
  expect(parts['lib/cards']!.used_by).toEqual(['src/page/index.html', 'src/page/theme.css']);
  expect(parts['lib/tags']!.used_by).toEqual(['scripts/build.ts', 'src/page/theme.css']);
  expect(parts['lib/icons']!.used_by).toEqual(['scripts/build.ts']);
  const sure = readImports(root, Object.keys(files), { sure: true });
  for (const file of ['src/page/index.html', 'src/page/theme.css', 'scripts/build.ts'])
    expect(sure(file)).toEqual([]);
});

test('a mapped project: its own places, one part per destination folder', async () => {
  const root = makeProject({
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
  const project = detectLayout(root);
  expect(project.layout).toBe('mapped');
  expect(project.valueFiles).toEqual(['styles/a-theme.css', 'base.css', 'styles/main.css']);
  expect(valuesOf(root).map((v) => [v.name, v.group, v.value])).toEqual([
    ['--color-a', 'color', 'red'],
    ['--layout-type-title', 'type', '40px'],
  ]);
  const parts = byId(await readParts(project));
  expect(Object.keys(parts)).toEqual(['button', 'lib/nav', 'lib/x']);
  expect(parts.button).toMatchObject({
    files: ['css/button.css', 'ui/button.tsx'],
    values: ['--color-a'],
  });
  expect(parts['lib/x']!.files).toEqual(['kit/x.css', 'kit/x.ts']);
});

test('placeholders are no design system, and neither is a project without a layout', () => {
  const web = makeProject({ 'src/tokens/tokens.css': PLACEHOLDER });
  expect(detectLayout(web)).toMatchObject({ layout: 'web', designSystem: false });
  const none = makeProject({ 'index.html': '' });
  expect(detectLayout(none)).toMatchObject({ layout: 'none', designSystem: false });
});

test('a file that cannot be read is named with its line', async () => {
  const root = makeProject({ ...WEB, 'design-system.map.json': '{\n  "tokens": {\n    oops\n}' });
  expect(() => detectLayout(root)).toThrow(/^design-system\.map\.json:3 /);
  for (const map of ['{"tokens": {"../x": "."}}', '{"tokens": {"C:/x": "."}}', '{"others": {}}']) {
    write(root, { 'design-system.map.json': map });
    expect(await codeOf(() => detectLayout(root))).toBe('unreadable_file');
  }
});

test('themes keep their selector where a short name would not tell them apart', () => {
  const root = makeProject({
    'src/tokens/tokens.css': `:root { --a: 1; }
      [data-draw='dark'] { --a: 2; } [data-theme='dark'] { --a: 3; } [data-theme='sea'] { --a: 4; } .page { --b: 5; }`,
  });
  const [a, b] = valuesOf(root);
  expect(Object.keys(a!.themes)).toEqual(["[data-draw='dark']", "[data-theme='dark']", 'sea']);
  expect(b).toMatchObject({ name: '--b', value: null, themes: { '.page': { value: '5' } } });
});

test('a file git ignores uses nothing, and one not yet added does', async () => {
  const root = makeProject({ ...WEB, '.gitignore': 'out/\n' });
  write(root, {
    'out/a.ts': `import '../src/components/card/Card';`,
    'src/new.ts': `import './components/card/Card';`,
  });
  git(root, 'status');
  const { card } = byId(await readParts(detectLayout(root)));
  expect(card!.used_by).toEqual(['src/new.ts', 'src/pages/Home.tsx']);
});
