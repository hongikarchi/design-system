import { expect, test } from 'vitest';
import { chainOf, linePath, mapPlaces, mapSize, type DependencyLink } from './dependency';

const links = (...l: string[]): DependencyLink[] => l.map((s) => ({ from: s[0]!, to: s[1]! }));
const at = (all: string, l: DependencyLink[]) =>
  Object.fromEntries([...mapPlaces([...all], l)].map(([id, p]) => [id, `${p.col} ${p.row}`]));

test('a thing stands right of all it waits for', () => {
  const p = mapPlaces([...'abcd'], links('ab', 'bc', 'ac', 'cd'));
  expect([...'abcd'].map((id) => p.get(id)!.col)).toEqual([0, 1, 2, 3]);
});

test('what waits for nothing stands right before what waits for it', () => {
  expect(mapPlaces([...'abcz'], links('ab', 'bc', 'zc')).get('z')!.col).toBe(1);
});

test('no two things share a place, whatever hangs together', () => {
  const all = 'abcdefghij';
  const places = at(all, links('ab', 'ac', 'bd', 'cd', 'ef', 'gf', 'gh'));
  expect(new Set(Object.values(places)).size).toBe(all.length);
});

test('a circle, a link to itself and one to an unknown thing are left out, and nothing is lost', () => {
  const p = at('abc', links('ab', 'bc', 'ca', 'aa', 'ax'));
  expect(Object.keys(p).sort()).toEqual(['a', 'b', 'c']);
  expect(p.c).toBe('2 0');
});

test('a chain holds all before and all after, and not what only shares a neighbour', () => {
  const l = links('ab', 'bc', 'ad', 'xc');
  expect([...chainOf(l, 'b')].sort()).toEqual(['a', 'b', 'c']);
  expect([...chainOf(l, 'a')].sort()).toEqual(['a', 'b', 'c', 'd']);
});

test('an empty map has no size, and a line that passes a column runs flat between the rows', () => {
  expect(mapSize([])).toEqual({ w: 0, h: 0 });
  expect(linePath({ col: 0, row: 0 }, { col: 2, row: 0 }).line).toContain('H');
  expect(linePath({ col: 0, row: 0 }, { col: 1, row: 0 }).line).not.toContain('H');
});
