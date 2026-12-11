import { expect, test } from 'vitest';
import { drawing, layout, ui, type TokenGroup } from './tokens';
import entry from './tokens.css?raw';

// Every value file, as text, by its path from this folder ('./ui/tokens.raw.css').
const files = import.meta.glob<string>('./*/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const imported = [...entry.matchAll(/@import\s+'([^']+)'/g)].map((m) => m[1] ?? '');
const paths = (groups: TokenGroup[]): string[] => groups.flatMap((g) => g.items.map((t) => t.path));

test('tokens.css imports every value file once', () => {
  expect([...imported].sort()).toEqual(Object.keys(files).sort());
});

test('every role of tokens.ts is declared in a value file', () => {
  const declared = new Set<string>();
  for (const css of Object.values(files))
    for (const match of css.matchAll(/(--[\w-]+)\s*:/g)) declared.add(match[1] ?? '');
  for (const path of paths([...ui, ...drawing, ...layout]))
    expect(declared.has('--' + path.replaceAll('/', '-')), path).toBe(true);
});

test('each role is named once, in its own system', () => {
  const all = paths([...ui, ...drawing, ...layout]);
  expect(new Set(all).size).toBe(all.length);
  expect(paths(drawing).every((p) => p.startsWith('draw/'))).toBe(true);
  expect(paths(layout).every((p) => p.startsWith('layout/'))).toBe(true);
  expect([paths(ui).length, paths(drawing).length, paths(layout).length]).toEqual([77, 80, 72]);
});
