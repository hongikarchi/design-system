import { expect, test } from 'vitest';
import { snapshotOf } from '../../../contracts/measure.js';
import { differences, measuredOf } from './compare';

/** A page opened at `root` whose one element has these styles, as a browser gives them. */
const shotAt = (root: string, styles: Record<string, string>) => {
  const names = Object.keys(styles);
  const style = {
    length: names.length,
    item: (i: number) => names[i]!,
    getPropertyValue: (name: string) => styles[name]!.replaceAll('<root>', root),
  };
  const body = {
    tagName: 'BODY',
    children: [],
    childNodes: [],
    getBoundingClientRect: () => ({ x: 0, y: 0, width: 10, height: 10 }),
  };
  return snapshotOf({ body, defaultView: { getComputedStyle: () => style } }, root);
};
const before = (styles: Record<string, string>) => shotAt('http://localhost/w/before/', styles);
const now = (styles: Record<string, string>) => shotAt('http://localhost/w/now/', styles);

test('the same picture is no difference, wherever a style names it', () => {
  const styles = {
    'background-image': 'url("<root>img/a.png"), url("<root>img/b.png")',
    'mask-image': 'url("<root>img/a.svg#m")',
    content: 'url("<root>img/a.png")',
    color: 'rgb(1, 2, 3)',
  };
  expect(differences(before(styles), now(styles))).toEqual([]);
});

test('another picture is one, named by its path in the project', () => {
  const [found, ...more] = differences(
    before({ 'background-image': 'url("<root>img/a.png")' }),
    now({ 'background-image': 'url("<root>img/b.png")' }),
  );
  expect(more).toEqual([]);
  expect(found!.changes).toEqual([
    { property: 'background-image', before: 'url("img/a.png")', after: 'url("img/b.png")' },
  ]);
});

test('what a page tells is taken only in the shape it should have', () => {
  const shot = { path: 'body', text: '', box: [0, 0, 1, 1], style: { color: 'red' } };
  const told = { title: 'a', height: 1, shots: [shot] };
  const read = (one: unknown) => measuredOf(one, new Set(['color']));
  expect(read(told)).toEqual(told);
  const styled = (style: unknown) => ({ ...told, shots: [{ ...shot, style }] });
  for (const other of [
    null,
    'here',
    { ...told, title: {} },
    { ...told, height: Infinity },
    { ...told, shots: {} },
    { ...told, shots: [null] },
    { ...told, shots: Array(50_001).fill(shot) },
    { ...told, shots: [{ ...shot, text: 'x'.repeat(4_000_001) }] },
    { ...told, shots: [{ ...shot, box: [0, 0, 1] }] },
    { ...told, shots: [{ ...shot, box: [0, 0, 1, NaN] }] },
    styled({ color: 1 }),
    styled({ constructor: 'x' }),
    styled(JSON.parse('{"__proto__":"x"}')),
  ])
    expect(read(other)).toBeNull();
});
