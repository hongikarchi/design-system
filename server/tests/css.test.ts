import { expect, test } from 'vitest';
import { readCss } from '../src/project/css.ts';
import { codeOf } from './fixture.ts';

const declarations = (text: string) => readCss(text, 'a.css').declarations;

test('gives each value its own characters, comments and line ends outside them', () => {
  const text =
    '\uFEFF:root {\r\n  /* a; b } */\r\n  --a: /* x */ 1px /* y */ ; --b:2px\r\n}\r\n.x{color:red}';
  const found = declarations(text);
  expect(found.map((d) => [d.name, d.value, d.line])).toEqual([
    ['--a', '1px', 3],
    ['--b', '2px', 3],
  ]);
  for (const d of found) expect(text.slice(d.valueStart, d.valueEnd)).toBe(d.value);
});

test('strings, addresses, brackets and braces hide what would end a value', () => {
  const found = declarations(
    `:root { --f: 'a;b}', "c\\"d"; --u: url(data:x;y/*z); --j: { a: b; }; --e: ; --l: a,\n    b; }`,
  );
  expect(found.map((d) => d.value)).toEqual([
    `'a;b}', "c\\"d"`,
    'url(data:x;y/*z)',
    '{ a: b; }',
    '',
    'a, b',
  ]);
});

test('tells the root from themes and conditions', () => {
  const found = declarations(`
    :root, :host { --a: 1 }
    @layer base { :root { --a: 2 } }
    @media (min-width: 600px) { :root { --a: 3 } }
    :root[data-theme='dark'] .page { --a: 4 }`);
  expect(found.map((d) => [d.value, d.isRoot, d.selector])).toEqual([
    ['1', true, ':root, :host'],
    ['2', true, ':root'],
    ['3', false, '@media (min-width: 600px) :root'],
    ['4', false, ":root[data-theme='dark'] .page"],
  ]);
});

test('lists the imports, whatever their form', () => {
  const { imports } = readCss(
    `@import './a.css';\n@import url("b.css") screen;\n@import url(c.css);`,
    'x.css',
  );
  expect(imports.map((i) => i.path)).toEqual(['./a.css', 'b.css', 'c.css']);
});

test.each([
  [':root {\n --a: 1px;\n', 1],
  [':root {}\n}', 2],
  [':root {\n --a: "x;\n}', 2],
  ['/* never\nclosed', 1],
  [':root {\n --a: calc(1px;\n}', 2],
])('refuses what it cannot read, with the line: %j', async (text, line) => {
  expect(await codeOf(() => readCss(text, 'a.css'))).toBe('unreadable_file');
  expect(() => readCss(text, 'a.css')).toThrow(`a.css:${line} `);
});
