import { expect, test } from 'vitest';
import {
  chainOf,
  circleOf,
  linePath,
  mapOf,
  mapPlaces,
  mapSize,
  mapStep,
  type DependencyLink,
} from './dependency';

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

test('what no line reaches stands under the rest, never in the last column', () => {
  const p = mapPlaces([...'xabcyz'], links('ab', 'bc'));
  const low = Math.max(...[...'abc'].map((id) => p.get(id)!.row));
  for (const id of 'xyz') {
    expect(p.get(id)!.row).toBeGreaterThan(low);
    expect(p.get(id)!.col).toBeLessThan(2);
  }
  expect(at('xy', [])).toEqual({ x: '0 0', y: '0 1' });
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

test('forty things that all hang together are placed at once, not after every way through them', () => {
  const all = Array.from({ length: 40 }, (_, i) => `n${i}`);
  const l = all.flatMap((from, i) => all.slice(i + 1).map((to) => ({ from, to })));
  expect(mapPlaces(all, l).get('n39')!.col).toBe(39);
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

test('a circle is all that waits on each other, not what only hangs on it', () => {
  const l = links('ab', 'bc', 'cb', 'cd');
  expect(circleOf(l, 'b')).toEqual(['c']);
  expect(circleOf(l, 'a')).toEqual([]);
  expect(circleOf(l, 'd')).toEqual([]);
  expect(circleOf(links('ab', 'bc', 'ca'), 'a').sort()).toEqual(['b', 'c']);
});

test('the lines that run back are drawn only when asked for, with room at both sides', () => {
  const l = links('ab', 'ba', 'bc', 'aa', 'xb');
  const without = mapOf([...'abc'], l);
  expect(without.lines.map((x) => x.from + x.to)).toEqual(['ab', 'bc']);
  expect([without.side, without.lines.some((x) => x.circle)]).toEqual([0, false]);
  const all = mapOf([...'abc'], l, { circles: true });
  expect(all.lines.map((x) => x.from + x.to + x.circle)).toEqual(['abtrue', 'batrue', 'bcfalse']);
  expect(all.side).toBeGreaterThan(0);
  expect(all.w).toBe(without.w + 2 * all.side);
  expect(mapOf([...'abc'], links('ab', 'bc'), { circles: true })).toEqual(
    mapOf([...'abc'], links('ab', 'bc')),
  );
});

test('an arrow key goes along a column, and to the nearest row of the next one', () => {
  const places = new Map([
    ['a', { col: 0, row: 0 }],
    ['b', { col: 0, row: 2 }],
    ['c', { col: 2, row: 0 }],
    ['d', { col: 2, row: 1 }],
    ['e', { col: 3, row: 5 }],
  ]);
  const go = (id: string, key: string) => mapStep(places, id, `Arrow${key}`);
  expect([go('a', 'Down'), go('b', 'Up'), go('a', 'Up'), go('b', 'Down')]).toEqual([
    'b',
    'a',
    undefined,
    undefined,
  ]);
  expect([go('b', 'Right'), go('d', 'Left'), go('d', 'Right'), go('e', 'Left')]).toEqual([
    'd',
    'a',
    'e',
    'd',
  ]);
  expect([go('a', 'Left'), mapStep(places, 'a', 'Enter'), go('x', 'Down')]).toEqual([
    undefined,
    undefined,
    undefined,
  ]);
});
