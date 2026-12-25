/// <reference types="node" />
import fs from 'node:fs';
import { expect, test } from 'vitest';

// What a project without React takes file by file (docs/ui.md, "Taking one part"): parts.css reaches nothing outside our
// parts, and every file that can be taken alone needs no other.

const read = (file: string) => fs.readFileSync(`src/lib/ui/${file}`, 'utf8');
const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
/** The rules of a stylesheet: what each is for, and what it says; those in @media too. */
const rules = (css: string) =>
  [...bare(css).matchAll(/([^{}]*)\{([^{}]*)\}/g)].map(([, list, body]) => ({
    list: list!.replace(/\s+/g, ' ').trim(),
    body: body!.replace(/\s+/g, ' ').trim(),
  }));
const OURS = /\.ui-|\[class\^='ui-'\]/;

test('every rule of parts.css names our classes or is limited to them', () => {
  /* the commas inside brackets are taken out with them, the innermost first */
  const outside = (list: string): string => {
    const less = list.replace(/\(([^()]*)\)/g, (_, inner: string) =>
      OURS.test(inner) ? '.ui-' : '',
    );
    return less === list ? list : outside(less);
  };
  const lists = rules(read('parts.css')).filter(({ list }) => !/^(from|to)$/.test(list));
  expect(lists.length).toBeGreaterThan(40);
  expect(
    lists.flatMap(({ list }) => outside(list).split(',')).filter((one) => !OURS.test(one)),
  ).toEqual([]);
});

test('what ui.css says of our classes, parts.css says too, word for word and in the same order', () => {
  const ours = (css: string) =>
    rules(css).filter(
      ({ list }) => OURS.test(list) && !/:where\( ?\[class\^=|\.ui-page\b/.test(list),
    );
  expect(ours(read('ui.css')).length).toBeGreaterThan(20);
  expect(ours(read('parts.css'))).toEqual(ours(read('ui.css')));
});

test('parts.css has no frame of a sample', () => {
  expect(read('parts.css')).not.toContain('.demo-');
});

test.each([
  'ui.css',
  'parts.css',
  ...fs
    .readdirSync('src/lib/ui/topics')
    .filter((file) => file.endsWith('.css'))
    .map((file) => `topics/${file}`),
])('%s loads no other file', (file) => {
  expect(bare(read(file))).not.toMatch(/@import|url\(['"]?(?!data:|#)/);
});

test.each(['above-keyboard.ts', 'icons.ts'])('%s imports nothing', (file) => {
  expect(read(file)).not.toMatch(/^\s*(import|export .* from) /m);
});
