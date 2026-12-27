import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { rawPlace, withoutPacked } from '../src/code/packed.ts';
import { linked } from './fixture.ts';

test('what a data: address holds is taken out; the address, the text around it and the lines stay', () => {
  const left = (text: string, what: string) => expect(withoutPacked(text)).toBe(what);
  left(
    '<img src="data:image/png;base64,iVBOR/+=" alt="a">',
    '<img src="data:image/png;base64," alt="a">',
  );
  left(
    'a{b:url(data:font/woff2;charset=utf-8;base64,d09G)}\nc{}',
    'a{b:url(data:font/woff2;charset=utf-8;base64,)}\nc{}',
  );
  left(
    `url("data:image/svg+xml;utf8,<svg fill='#fff'/>") red`,
    'url("data:image/svg+xml;utf8,") red',
  );
  left(
    "a = `data:image/svg+xml,%3csvg%20width='.5'%20fill%3D'none'%3e%3c/svg%3e`;",
    'a = `data:image/svg+xml,`;',
  );
  left(`url(data:image/svg+xml,%3Csvg%20fill=%23fff%3E) red`, 'url(data:image/svg+xml,) red');
  left(
    String.raw`x = "<i s=\"data:image/svg+xml,<b/>\" t>"; y`,
    String.raw`x = "<i s=\"data:image/svg+xml,\" t>"; y`,
  );
  left('const a = {data:b,c:1}; "metadata: x, y"', 'const a = {data:b,c:1}; "metadata: x, y"');
});

test('a page is measured without its pictures, and still named when it is too large', async () => {
  const picture = `<img src="data:image/jpeg;base64,${'QUJD'.repeat(600_000)}">`;
  const svg = `<img src='data:image/svg+xml;utf8,<svg><path fill="#abcabc"/></svg>'>`;
  const page = `${picture}\n${svg}\n<p style="color:#112233">`;
  const { read } = linked({
    'page.html': page,
    'a.js': `const s = "data:image/svg+xml;utf8,<path fill='#defdef'/>", c = '#445566';`,
    'long.html': page + ' '.repeat(1024 * 1024),
    'huge.html': page + `<img src="data:image/jpeg;base64,${'QUJD'.repeat(9 * 1024 * 1024)}">`,
  });
  const { values, skipped } = await read('list_code_values');
  expect(values.map(({ use: _use, name: _name, ...rest }) => rest)).toEqual([
    { kind: 'color', value: '#112233', where: ['page.html:3'] },
    { kind: 'color', value: '#445566', where: ['a.js:1'], in_script: true },
  ]);
  expect(skipped).toEqual(['huge.html', 'long.html']);
});

/** Valid scripts with an address in them, each with what is left of it. Taking out too much broke them. */
const SCRIPTS: Record<string, [text: string, left: string]> = {
  'a template with code after it': [
    'const a = `data:text/javascript,${encode(`f("https://x.example", b);`)}`;',
    'const a = `data:text/javascript,${encode(`f("https://x.example", b);`)}`;',
  ],
  'no quotes, in a template': [
    'const a = `url(data:image/svg+xml,%3Csvg${encode(`<svg>`)})`;',
    'const a = `url(data:image/svg+xml,${encode(`<svg>`)})`;',
  ],
  'a quote of its own, in a template': [
    'const a = `<img src="data:image/svg+xml,%3Csvg${encode(`<svg a="b">`)}">`;',
    'const a = `<img src="data:image/svg+xml,${encode(`<svg a="b">`)}">`;',
  ],
  'the template ends before its quote does': [
    'const a = `<img\n src="data:image/svg+xml,%3Csvg` + encode("a") + `">`;',
    'const a = `<img\n src="data:image/svg+xml,` + encode("a") + `">`;',
  ],
  'the string ends before its quote does': [
    `const a = '<img src="data:image/svg+xml,%3Csvg' + encode("a") + '">';`,
    `const a = '<img src="data:image/svg+xml,' + encode("a") + '">';`,
  ],
  'the string ends with the line': [
    `const a = "url('data:image/svg+xml," +\n  encode(svg) +\n  "')";`,
    `const a = "url('data:image/svg+xml," +\n  encode(svg) +\n  "')";`,
  ],
  'a second one on the line': [
    `const a = ['url("data:,%3Ca")', 'url("data:,%3Cb' + encode("c") + '")'];`,
    `const a = ['url("data:,")', 'url("data:,' + encode("c") + '")'];`,
  ],
  'a string that goes on in the next line': [
    'const a = "data:image/svg+xml,<svg>\\\r\n</svg>";',
    'const a = "data:image/svg+xml,\\\r\n</svg>";',
  ],
  'no quotes, before one that is escaped': [
    String.raw`const a = "<img src=data:image/svg+xml,%3Csvg\">";`,
    String.raw`const a = "<img src=data:image/svg+xml,\">";`,
  ],
};

test('what is taken out of a script leaves it a script', () => {
  for (const [how, [text, left]] of Object.entries(SCRIPTS)) {
    expect(withoutPacked(text), how).toBe(left);
    const place = rawPlace(text);
    expect(text.slice(place(left.length - 1)), how).toBe(';');
  }
});

test('a script with an address in it is read, and its lines are counted right', async () => {
  const files = Object.values(SCRIPTS).map(([text], i): [string, string] => [
    `src/a${i}.jsx`,
    `${text}\nexport const Card${i} = () => <p style={{ color: '#11223${i}' }}>{a}</p>;\n`,
  ]);
  const { read } = linked(Object.fromEntries(files));
  const { values, skipped } = await read('list_code_values');
  expect(skipped).toEqual([]);
  const where = values.flatMap((one) => [one, ...(one.near ?? [])]).flatMap((one) => one.where);
  expect(where.sort()).toEqual(
    files.map(([file, text]) => `${file}:${text.split('\n').length - 1}`),
  );
  const parts = await read('list_code_parts');
  expect(parts.skipped).toEqual([]);
  expect(parts.parts.map((one) => one.name)).toEqual(files.map((_, i) => `Card${i}`));
});

test('UTF-8 is read as UTF-8, also with the character that stands for a broken one in it', async () => {
  const { read, root } = linked({
    'a.jsx': "const 색 = '\ufffd'; export const Card = () => <p>{색}</p>;",
  });
  const marked = "\ufeffexport const Mark = () => <p title='?' />;";
  fs.writeFileSync(
    path.join(root, 'b.jsx'),
    Buffer.from(marked).map((byte) => (byte === 63 ? 0xff : byte)),
  );
  execFileSync('git', ['-C', root, 'add', '-A']);
  const { parts, skipped } = await read('list_code_parts');
  expect(skipped).toEqual([]);
  expect(parts.map((one) => one.name)).toEqual(['Card', 'Mark']);
});
