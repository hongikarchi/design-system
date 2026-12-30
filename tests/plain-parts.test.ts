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
  /* what stands before each brace; a rule inside another (&) reaches no further than that one, which is looked at too */
  const lists = [...bare(read('parts.css')).matchAll(/([^{};]*)\{/g)]
    .map(([, list]) => list!.replace(/\s+/g, ' ').trim())
    .filter((list) => !/^(@|&|(from|to)$)/.test(list));
  expect(lists.length).toBeGreaterThan(40);
  expect(
    lists.flatMap((list) => outside(list).split(',')).filter((one) => !OURS.test(one)),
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

const TOPICS = fs.readdirSync('src/lib/ui/topics').filter((file) => file.endsWith('.css'));
const samples = (file: string) => file.endsWith('.samples.css');

test('no stylesheet a project takes has a rule of a sample; those stand apart and only the catalogue loads them', () => {
  for (const file of [
    'parts.css',
    ...TOPICS.filter((one) => !samples(one)).map((one) => `topics/${one}`),
  ])
    expect(bare(read(file)), file).not.toContain('.demo-');
  const catalogue = fs.readFileSync('src/pages/catalog.css', 'utf8');
  for (const file of TOPICS.filter(samples))
    expect(catalogue).toContain(
      `topics/${file.replace('.samples', '')}';\n@import '../lib/ui/topics/${file}';`,
    );
});

test.each(['ui.css', 'parts.css', ...TOPICS.map((file) => `topics/${file}`)])(
  '%s loads no other file',
  (file) => {
    expect(bare(read(file))).not.toMatch(/@import|url\((?!['"]?(data:|#))/);
  },
);

test.each(['above-keyboard.ts', 'icons.ts'])(
  '%s imports nothing: a project takes it alone',
  (file) => {
    expect(read(file)).not.toMatch(/^\s*(import|export .* from) /m);
  },
);

test('no markup of a part has a value that was never set, nor a tag with one attribute twice', () => {
  const { components } = JSON.parse(fs.readFileSync('public/figma/components.json', 'utf8')) as {
    components: { id: string; variants: { html: string }[] }[];
  };
  const bad = components.flatMap(({ id, variants }) =>
    variants.flatMap(({ html }) =>
      (html.match(/<[a-z][^<>]*>/g) ?? [])
        .filter((tag) => {
          const names = [...tag.matchAll(/\s([\w-]+)="[^"]*"/g)].map(([, name]) => name);
          return tag.includes('="undefined"') || new Set(names).size < names.length;
        })
        .map((tag) => `${id}: ${tag}`),
    ),
  );
  expect([...new Set(bad)]).toEqual([]);
});
