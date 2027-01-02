import { expect, test } from 'vitest';
import { swingFigure } from './swing-figure';

const rows = [
  { name: '작은 것', value: 10, opposite: -20 },
  { name: '모르는 것', value: null, opposite: null },
  { name: '큰 것', note: '500원 올림', value: 50, opposite: -100 },
];

test('the longest bar of either side is the first, on one scale', () => {
  const figure = swingFigure({ rows, unit: '원' });
  expect(figure.rows.map((r) => r.name)).toEqual(['큰 것', '작은 것', '모르는 것']);
  expect(figure.rows.map((r) => [r.left?.run, r.right?.run])).toEqual([[100, 50], [20, 10], [0, 0]]); // prettier-ignore
  expect(figure.rows[0]!.right).toMatchObject({
    words: '+50',
    way: 'gain',
    said: '큰 것, 500원 올림\n이렇게 하면 +50원',
  });
  expect(swingFigure({ rows, max: 200 }).rows[0]!.left!.run).toBe(50);
});

test('the side is what is done; the sign says what comes of it', () => {
  const [row] = swingFigure({ rows: [{ name: '가', value: -5, opposite: 3 }] }).rows;
  expect([row!.left!.way, row!.right!.way]).toEqual(['gain', 'loss']);
});

test('not known is no zero, and a side nobody asks for is not drawn', () => {
  const { rows: drawn } = swingFigure({ rows });
  expect(drawn[2]!.left).toMatchObject({ words: '모름', way: undefined });
  const one = swingFigure({ rows: [{ name: '가', value: 0 }] });
  expect([one.both, one.rows[0]!.left, one.rows[0]!.right!.words]).toEqual([false, undefined, '0']);
  expect(one.table.heads).toEqual(['이름', '이렇게 하면']);
});

test('a row goes one way only: the other side is not there, and zero is', () => {
  const { both, rows, table, room } = swingFigure({
    rows: [
      { name: '가', opposite: -3 },
      { name: '나', value: 0 },
    ],
  });
  expect([both, rows[0]!.right, rows[1]!.left, room > 0]).toEqual([true, undefined, undefined, true]); // prettier-ignore
  expect(rows[1]!.right).toMatchObject({ words: '0', way: undefined });
  expect(table.rows.map((r) => r.cells.map((c) => c.words))).toEqual([
    ['−3', '없음'],
    ['없음', '0'],
  ]);
});

test('amounts to one decimal when asked; in full they are as before', () => {
  const given = { rows: [{ name: '가', value: 123456, opposite: -40 }], unit: '원' };
  expect(swingFigure(given).rows[0]!.right!.words).toBe('+12만');
  const { left, right } = swingFigure({ ...given, digits: 1 }).rows[0]!;
  expect([left!.words, right!.words]).toEqual(['−40', '+12.3만']);
  expect(right!.said).toContain('+123,456원');
});
