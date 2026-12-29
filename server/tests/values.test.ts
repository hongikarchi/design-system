import { expect, test } from 'vitest';
import { addDeclaration } from '../src/project/edit-css.ts';
import { readCss } from '../src/project/css.ts';
import { changeMirror } from '../src/project/mirror.ts';
import { codeOf, git, linked, PLACEHOLDER, read, WEB } from './fixture.ts';

const CSS = 'src/tokens/tokens.css';
const MIRROR = 'src/tokens/tokens.ts';
const TOKENS_TS = `// the same values
export const tokens = {
  color: {
    accent: '#d0664a', // the point colour
    focus: '#d0664a',
  },
  space: {
    '8': 8,
  },
  type: {
    body: {
      fontFamily: "'Noto Sans KR', sans-serif",
      fontSize: 16,
    },
  },
} as const;

export type Tokens = typeof tokens;
`;
const MIRRORED = { ...WEB, [MIRROR]: TOKENS_TS };
/** The lines of the last commit a working folder changed. */
const changedLines = (root: string): string[] =>
  git(root, 'diff', '-U0')
    .split('\n')
    .filter((line) => /^[+-][^+-]/.test(line));

test('a changed value changes its own characters, in the CSS and in the mirror', async () => {
  const { root, commit } = linked(MIRRORED);
  const done = await commit('update_value', {
    changes: [
      { name: '--color-accent', value: '#123456' },
      { name: '--type-body-font-size', value: '17px' },
      { name: '--color-accent', value: '#abcdef', theme: 'dark' },
    ],
  });
  expect(done.written).toEqual([CSS, MIRROR]);
  expect(done.also).toEqual({ values: ['--color-focus', '--color-veil'], parts: ['button'] });
  expect(changedLines(root)).toEqual([
    '-  --color-accent: #d0664a; /* the one point colour */',
    '+  --color-accent: #123456; /* the one point colour */',
    '-  --type-body-font-size: 16px;',
    '+  --type-body-font-size: 17px;',
    '-  --color-accent: #e48a6c;',
    '+  --color-accent: #abcdef;',
    "-    accent: '#d0664a', // the point colour",
    "-    focus: '#d0664a',",
    "+    accent: '#123456', // the point colour",
    "+    focus: '#123456',",
    '-      fontSize: 16,',
    '+      fontSize: 17,',
  ]);
});

test('a reference is written as given, and into the mirror as what it comes to', async () => {
  const { root, commit } = linked(MIRRORED);
  await commit('update_value', {
    changes: [{ name: '--space-8', value: ' var(--size-control) ' }],
  });
  expect(read(root, CSS)).toContain('--space-8: var(--size-control);');
  expect(read(root, MIRROR)).toContain("'8': 30,");
});

test.each([
  ['--color-accent', 'red; } body { color: red', 'invalid_value'],
  ['--color-accent', 'red; --z: 1', 'invalid_value'],
  ['--color-accent', '#fff /* x */', 'invalid_value'],
  ['--color-accent', '"', 'invalid_value'],
  ['--color-accent', '', 'invalid_value'],
  ['--color-accent', '12px', 'invalid_value'],
  ['--color-accent', 'var(--space-8)', 'invalid_value'],
  ['--color-accent', 'var(--color-focus)', 'invalid_value'], // back to itself
  ['--color-accent', 'var(--color-none)', 'value_not_found'],
  ['--space-8', '12', 'invalid_value'],
  ['--space-8', '#fff', 'invalid_value'],
  ['--space-8', '0', 'no error'],
  ['--space-8', 'clamp(4px, 1vw, 8px)', 'no error'],
  ['--space-8', 'var(--none, 4px)', 'no error'],
  ['--type-body-font-size', '17', 'invalid_value'],
  ['--color-accent', 'oklch(60% 0.1 40)', 'no error'],
  ['--motion-fast', '200ms', 'no error'],
  ['--none', '1px', 'value_not_found'],
])('%s to %j: %s', async (name, value, code) => {
  const { preview } = linked(WEB);
  expect(await codeOf(() => preview('update_value', { changes: [{ name, value }] }))).toBe(code);
});

test('a size a project writes without a unit stays one', async () => {
  const { preview } = linked({
    [CSS]: ':root { --draw-line-w: 0.3; --type-body-line-height: 1.5 }',
  });
  const to = (name: string, value: string) =>
    codeOf(() => preview('update_value', { changes: [{ name, value }] }));
  expect(await to('--draw-line-w', '0.5')).toBe('no error');
  expect(await to('--type-body-line-height', '1.6')).toBe('no error');
});

test('a theme that does not declare the value is refused, with those that do', async () => {
  const { preview } = linked(WEB);
  const asked = preview('update_value', {
    changes: [{ name: '--color-accent', value: 'red', theme: 'sea' }],
  });
  await expect(asked).rejects.toMatchObject({ code: 'value_not_found', list: ['dark'] });
});

test('a new value goes to the end of :root and into the mirror', async () => {
  const { root, commit, preview } = linked(MIRRORED);
  const add = (name: string, value: string, group: string) => ({ name, value, group });
  await commit('create_value', add('--color-accent-strong', '#b4532f', 'color'));
  await commit('create_value', add('--space-12', '12px', 'space'));
  await commit('create_value', add('--radius-m', '10px', 'radius'));
  expect(changedLines(root)).toEqual([
    '+  --color-accent-strong: #b4532f;',
    '+  --space-12: 12px;',
    '+  --radius-m: 10px;',
    "+    accentStrong: '#b4532f',",
    "+    '12': 12,",
    '+  radius: {',
    '+    m: 10,',
    '+  },',
  ]);
  const code = (input: object) => codeOf(() => preview('create_value', input));
  expect(await code(add('--space-12', '1px', 'space'))).toBe('value_exists');
  expect(await code(add('--space-9', '9', 'space'))).toBe('invalid_value');
  expect(await code(add('--space-9', '9px', 'color'))).toBe('invalid_value');
  expect(await code(add('--a b', '9px', 'space'))).toBe('invalid_value');
  expect(await code(add('space-9', '9px', 'space'))).toBe('invalid_value');
  expect(await code({ ...add('--space-9', '9px', 'space'), file: 'x.css' })).toBe('file_required');
});

test.each([
  [':root { --a: 1px }\n', ':root { --a: 1px; --b: 2px; }\n'],
  [
    ':root {\r\n\t--a: 1px; /* x */\r\n}\r\n',
    ':root {\r\n\t--a: 1px; /* x */\r\n\t--b: 2px;\r\n}\r\n',
  ],
  [':root {}\n', ':root {\n  --b: 2px;\n}\n'],
  ["@import './a.css';\n", "@import './a.css';\n\n:root {\n  --b: 2px;\n}\n"],
  [':root {\n  --a: 1px /* x */\n}', ':root {\n  --a: 1px; /* x */\n  --b: 2px;\n}'],
  [':root{--a:{x:1}}', ':root{--a:{x:1}; --b: 2px;}'],
  [':root {\n  .x { --a: 1px }\n}', ':root {\n  .x { --a: 1px }\n  --b: 2px;\n}'],
])('a declaration is added in the form of %j', (text, want) => {
  const file = { file: 'a.css', text, sheet: readCss(text, 'a.css') };
  expect(addDeclaration(file, '--b', '2px')).toBe(want);
});

test('a project with several value files has to be told which', async () => {
  const { root, preview, commit } = linked({
    'design-system.map.json': '{"tokens": {"a.css": "a.css", "b.css": "b.css"}}',
    'a.css': ':root { --a: 1px; }\n',
    'b.css': ':root { --b: 1px; }\n',
  });
  const input = { name: '--space-c', value: '2px', group: 'space' };
  await expect(preview('create_value', input)).rejects.toMatchObject({
    code: 'file_required',
    list: ['a.css', 'b.css'],
  });
  await commit('create_value', { ...input, file: 'b.css' });
  expect(read(root, 'b.css')).toBe(':root { --b: 1px; --space-c: 2px; }\n');
});

test('a value is deleted everywhere it is declared, and only when nothing uses it', async () => {
  const files = {
    ...MIRRORED,
    [CSS]: `:root {\n  --color-old: red; /* unused */\n  --color-new: blue;\n  --space-x: 1px;\n  --space-y: 2px;\n}\n[data-theme='dark'] {\n  --color-old: pink;\n  --color-new: navy;\n}\n`,
    [MIRROR]: `export const tokens = {\n  color: {\n    old: 'red',\n    new: 'blue',\n  },\n  space: {\n    x: 1,\n  },\n};\n`,
    'src/a.ts': `import { tokens } from './tokens/tokens';\nexport const x = [tokens.space['x'], tokens.color.newest];`,
    'src/b.ts': 'export const at = (k: string) => `var(--space-y${k})`;',
    'src/components/button/Button.css': '/* var(--color-old) */',
  };
  const { root, commit, preview } = linked(files);
  await commit('delete_value', { name: '--color-old' });
  expect(changedLines(root)).toEqual([
    '-  --color-old: red; /* unused */',
    '-  --color-old: pink;',
    "-    old: 'red',",
  ]);
  const users = async (name: string) =>
    preview('delete_value', { name }).then(
      () => 'free',
      (error: { code: string; list: string[] }) => [error.code, ...error.list],
    );
  expect(await users('--space-x')).toEqual(['in_use', 'src/a.ts']);
  expect(await users('--space-y')).toEqual(['in_use', 'src/b.ts']);
  expect(await users('--color-new')).toBe('free');
});

test('a value another value or a rule of a value file uses is not deleted', async () => {
  const { preview } = linked({
    [CSS]: ':root { --a: 1px; --b: var(--a); --c: 1px; --c-2: 1px }\n.x { gap: var(--c); }',
  });
  const list = (name: string) =>
    preview('delete_value', { name }).catch((error: { list: string[] }) => error.list);
  expect(await list('--a')).toEqual(['--b']);
  expect(await list('--c')).toEqual([CSS]);
  expect(await list('--c-2')).toMatchObject({ files: [{ path: CSS }] });
});

test('placeholders and projects without a layout take no value', async () => {
  for (const files of [
    [CSS, PLACEHOLDER],
    ['index.html', ''],
  ] as const) {
    const { preview } = linked({ [files[0]]: files[1] });
    const changes = [{ name: '--color-text', value: 'red' }];
    expect(await codeOf(() => preview('update_value', { changes }))).toBe('no_layout');
    expect(await codeOf(() => preview('delete_value', { name: '--color-text' }))).toBe('no_layout');
  }
});

test('a tokens.ts of another shape is left alone', async () => {
  for (const text of [
    'export const ui = [];',
    "export const tokens = { color: { accent: pick('x') } };",
    'export const tokens = { ...base };',
  ])
    expect(changeMirror(text, [{ name: '--color-accent', resolved: 'red', add: true }])).toBeNull();
});

test('a mirror can be read after a change, however its last value, comma and comments stand', () => {
  const read = (text: string) => new Function(text.replace('export const tokens =', 'return'))();
  const change = (object: string, resolved: string | null) =>
    changeMirror(`export const tokens = ${object};\n`, [{ name: '--b-c', resolved, add: true }])!;
  for (const last of [
    '1',
    '1,',
    '1 /* n */',
    '1 /* n */,',
    '1, /* n */',
    '1 /* n\n , */',
    '1, /*\n*/',
  ])
    for (const [open, close] of [
      ['', ''],
      [' ', ' '],
      ['\n', '\n'],
      ['\n', ''],
      ['\r\n', '\r\n'],
    ])
      for (const [object, value] of [
        [`{${open}a: ${last}${close}}`, { a: 1, b: { c: 2 } }],
        [`{${open}b: {a: ${last}${close}}}`, { b: { a: 1, c: 2 } }],
        [`{${open}b: {a: ${last} // n, m\n}${close}}`, { b: { a: 1, c: 2 } }],
      ] as const)
        expect(read(change(object, '2').text), object).toEqual(value);
  for (const gap of ['', ' ', ' /* n */', ' // n, m\n', ' /* n\n */ '])
    for (const [object, value] of [
      [`{b: {c: 2${gap}, a: 1}}`, { b: { a: 1 } }],
      [`{\n  b: {c: 2}${gap},\n  a: 1${gap}}`, { a: 1 }],
    ] as const)
      expect(read(change(object, null).text), object).toEqual(value);
  // what is not changed stays as it is
  expect(change('{a: 1 /* one */}', '2').text).toBe(
    'export const tokens = {a: 1, /* one */\n  b: {\n    c: 2,\n  },\n};\n',
  );
});

test('changes of the mirror made together come to what they come to one by one', () => {
  const text = `export const tokens = {\n  a: { b: 1, c: 'x' },\n  aB: 2,\n  d: 3, // three\n  e: "4",\n};\n`;
  const changes = [
    { name: '--d', resolved: '10000px' },
    { name: '--a-b', resolved: '"long" text' },
    { name: '--none', resolved: '1px' },
    { name: '--a-n', resolved: '5px', add: true },
    { name: '--a-n', resolved: '6px' },
    { name: '--e', resolved: null },
    { name: '--none', resolved: null },
    { name: '--a', resolved: '7px', add: true },
    { name: '--a-c', resolved: '8px' },
    { name: '--d', resolved: '9px' },
  ];
  const left: string[] = [];
  const last = changes.reduce((now, change) => {
    const next = changeMirror(now, [change])!;
    left.push(...next.left);
    return next.text;
  }, text);
  expect(changeMirror(text, changes)).toEqual({ text: last, left });
  expect(left).toEqual(['--a']);
});

test('a name finds its place in the mirror whatever is there', () => {
  const add = (text: string, name: string) =>
    changeMirror(`export const tokens = ${text};`, [{ name, resolved: '4px', add: true }])!;
  expect(add('{}', '--type-body-font-size').text).toContain(
    '{\n  type: {\n    body: {\n      fontSize: 4,\n    },\n  },\n}',
  );
  expect(add("{\n  color: {\n    ink: 'a',\n  },\n}", '--color-ink-2').text).toContain(
    "'ink-2': 4,",
  );
  expect(add('{ a: { b: { c: 1 } } }', '--a-b')).toMatchObject({ left: ['--a-b'] });
});
