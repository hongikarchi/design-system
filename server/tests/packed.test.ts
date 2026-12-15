import { expect, test } from 'vitest';
import { readCodeValues } from '../src/code/code-values.ts';
import { withoutPacked } from '../src/code/packed.ts';
import { detectLayout } from '../src/project/layout.ts';
import { makeProject } from './fixture.ts';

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
  const root = makeProject({
    'page.html': page,
    'a.js': `const s = "data:image/svg+xml;utf8,<path fill='#defdef'/>", c = '#445566';`,
    'long.html': page + ' '.repeat(1024 * 1024),
    'huge.html': page + `<img src="data:image/jpeg;base64,${'QUJD'.repeat(9 * 1024 * 1024)}">`,
  });
  const { values, skipped } = await readCodeValues(detectLayout(root));
  expect(values.map(({ use: _use, name: _name, ...rest }) => rest)).toEqual([
    { kind: 'color', value: '#112233', where: ['page.html:3'] },
    { kind: 'color', value: '#445566', where: ['a.js:1'], in_script: true },
  ]);
  expect(skipped).toEqual(['huge.html', 'long.html']);
});
