import { expect, test } from 'vitest';
import type { CodeValue } from '../../contracts/operations.ts';
import { linked, WEB, write } from './fixture.ts';

/* `list_code_values`. How a single text is read is tested beside the code that reads it. */

/** An entry without what is suggested of it. */
const bare = ({ use: _use, name: _name, ...rest }: CodeValue) => rest;
const byValue = (values: CodeValue[]) =>
  Object.fromEntries(values.map((one) => [`${one.kind} ${one.value}`, one.where]));

test('list_code_values: every use, the most used first, by its most used writing', async () => {
  const { root, read } = linked({
    'a.css': '.a { color: #FFF; background: #ffffff }\n.b { color: #ffffff; font-size: 16px }\n',
    'b/page.HTML': Buffer.from([
      ...Buffer.from('<p title="'),
      0xb0,
      0xa1,
      ...Buffer.from('">\n<p style="color:red">'),
    ]),
    'c.tsx': 'const x = { fontSize: 16 };\n<p style={{ margin: 16 }} />;\n',
    'd.vue': '<style>a { color: #123 }</style>',
    'large.css': 'a { color: #456 }'.padEnd(1024 * 1024 + 1),
    'broken.js': 'const style = {{',
  });
  write(root, { 'new.css': 'a { color: #789 }' });
  const { values, skipped } = await read('list_code_values');
  expect(values.map((one) => one.value)).toEqual(['#ffffff', 'red', '16px', '16px']);
  expect(byValue(values)).toEqual({
    'color #ffffff': ['a.css:1', 'a.css:1', 'a.css:2'],
    'color red': ['b/page.HTML:2'],
    'type 16px': ['a.css:2', 'c.tsx:1'],
    'space 16px': ['c.tsx:2'],
  });
  expect(skipped).toEqual(['broken.js', 'large.css']);
});

test('the value files and their mirror are left out, the parts are not', async () => {
  const { read } = linked({
    ...WEB,
    'src/tokens/tokens.ts': `export const tokens = { type: { body: { fontSize: 16 } } };`,
    'src/components/card/Card.css': '.card { padding: 3px }',
  });
  const { values } = await read('list_code_values');
  expect(byValue(values)).toEqual({ 'space 3px': ['src/components/card/Card.css:1'] });
});

test('both operations answer for a project without a design system', async () => {
  const { read } = linked({ 'a.css': 'a { color: red }' });
  expect(await read('list_code_values')).toEqual({
    values: [
      { kind: 'color', value: 'red', where: ['a.css:1'], use: { text: 1 }, name: '--color-accent' },
    ],
    skipped: [],
  });
  expect(await read('list_code_parts')).toEqual({ parts: [], skipped: [] });
});

test('list_code_values: what only scripts have is marked, and a variable type is set in gives its size', async () => {
  const { read } = linked({
    'a.css': `:root { --fs-a: 13px; --fs-b: var(--fs-c); --fs-c: 1.2rem; --gap: 7px; --font: 600 17px/20px x }
.a { font-size: var(--fs-a); font: 700 var(--fs-b)/var(--gap) x; color: #111 } .b { font: var(--font) }`,
    'b.js': `const ink = '#111', line = '#222222', more = ['#222222'];`,
  });
  const { values } = await read('list_code_values');
  expect(values.map(bare)).toEqual([
    { kind: 'color', value: '#111', where: ['a.css:2', 'b.js:1'] },
    { kind: 'color', value: '#222222', where: ['b.js:1', 'b.js:1'], in_script: true },
    { kind: 'type', value: '1.2rem', where: ['a.css:1'] },
    { kind: 'type', value: '13px', where: ['a.css:1'] },
    { kind: 'type', value: '17px', where: ['a.css:1'] },
  ]);
});

test('a built file adds only what no other file has', async () => {
  const bundle = `(() => {\n  // src/a.js\n  // src/b.js\n  // node_modules/c/c.js\n  x.style.color = '#111'; x.style.color = '#222';\n})();`;
  const { read } = linked({
    'src/a.js': `x.style.color = '#111';`,
    'public/all.js': bundle,
    'public/a.min.css': 'a{color:#111;margin:3px}',
  });
  expect(byValue((await read('list_code_values')).values)).toEqual({
    'color #111': ['src/a.js:1'],
    'color #222': ['public/all.js:5'],
    'space 3px': ['public/a.min.css:1'],
  });
});
