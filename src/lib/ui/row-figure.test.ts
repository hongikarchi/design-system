import { expect, test } from 'vitest';
import { rowFigure, rowTable } from './row-figure';

const things = [
  { name: '가', value: 91 },
  { name: '나', value: 80 },
  { name: '다', value: null, reason: '분실' },
  { name: '라', value: 76, atLeast: true },
];

test('the scale begins at zero, so near amounts stand near', () => {
  const { lines, rows } = rowFigure({ things, unit: '점' });
  expect([lines[0]!.words, lines[0]!.x, lines.at(-1)!.x]).toEqual(['0', 0, 100]);
  expect(rows[0]!.at! - rows[1]!.at!).toBeLessThan(12);
});

test('ends of its own, widened for what lies outside them', () => {
  const own = rowFigure({ things: [{ name: '가', value: 4.2 }], unit: '점', min: 1, max: 5 });
  expect(own.lines.map((l) => l.words)).toEqual(['1', '2', '3', '4', '5']);
  expect(own.rows[0]!.at).toBeCloseTo(80);
  const low = rowFigure({ things: [{ name: '가', value: -20 }], unit: '점', max: 60 });
  expect(low.rows[0]!.at).toBeGreaterThanOrEqual(0);
});

test('a scale with an end of its own ends there', () => {
  const words = (min: number, max: number, value = max) =>
    rowFigure({ things: [{ name: '가', value }], min, max })
      .lines.map((l) => l.words)
      .join(' ');
  expect(words(0, 100)).toBe('0 25 50 75 100');
  expect(words(50, 100)).toBe('50 60 70 80 90 100');
  expect(words(0, 5)).toBe('0 1 2 3 4 5');
  expect(words(0, 100, 120)).toBe('0 50 100 150');
  expect(words(0, 97)).toBe('0 50 100 150');
});

test('a dot says how far it is from the goal and the average; at least does not', () => {
  const { rows, marks } = rowFigure({ things, unit: '점', target: 80, average: 82.3 });
  expect(marks.map((m) => m.words)).toEqual(['목표 80점', '평균 82.3점']);
  expect(rows[0]!.said).toEqual(['가 91점', '목표보다 11점 많음', '평균보다 8.7점 많음']);
  expect(rows[1]!.said[1]).toBe('목표와 같음');
  expect(rows[2]).toMatchObject({ amount: '모름: 분실', at: undefined, said: ['다 모름: 분실'] });
  expect(rows[3]).toMatchObject({ said: ['라 76점 이상'], atLeast: true });
});

test('the marked one is the stop of the Tab key, the others are quieter', () => {
  const { rows } = rowFigure({
    things: things.map((t, i) => ({ ...t, mark: i === 3 })),
    unit: '점',
  });
  expect(rows.map((r) => [r.stop, r.faded])).toEqual([
    [false, true],
    [false, true],
    [false, true],
    [true, false],
  ]);
});

test('as a table, and with nothing known', () => {
  expect(rowTable({ things, unit: '점', target: 80 }).rows.at(-1)).toEqual({
    name: '목표',
    cells: [{ words: '80점', long: false }],
  });
  const none = rowFigure({ things: [{ name: '가', value: null, known: '3점 미만' }], unit: '점' });
  expect(none.rows[0]!.amount).toBe('3점 미만');
  expect(none.lines.every((l) => Number.isFinite(l.x))).toBe(true);
});
