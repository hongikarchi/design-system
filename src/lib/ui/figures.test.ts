import { expect, test } from 'vitest';
import {
  axisLines,
  columnFigure,
  fullAmount,
  lineFigure,
  rankFigure,
  sharedScale,
  shortAmount,
  splitFigure,
  type MonthFigure,
} from './figures';

const months = (...values: (number | null)[]): MonthFigure[] =>
  values.map((value, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, value }));

test('amounts, in short and in full', () => {
  expect([9220000, 120000000, 100000000, 95000, 9500, 0].map((n) => shortAmount(n))).toEqual([
    '922만',
    '1.2억',
    '1억',
    '9.5만',
    '9,500',
    '0',
  ]);
  expect(shortAmount(99996000)).toBe('1억'); // not 10,000만
  expect(shortAmount(-3400000)).toBe('−340만');
  expect(fullAmount(-3400000, '원')).toBe('−3,400,000원');
});

test('the lines of an axis are written so that they can be told apart', () => {
  expect([120000000, 125000000, 130000000].map((n) => shortAmount(n, 5000000))).toEqual([
    '1.2억',
    '1.25억',
    '1.3억',
  ]);
});

test('an axis has four or five lines, 1, 2 or 5 apart, and holds every value', () => {
  expect(axisLines([6400000, 9220000])).toEqual([6000000, 7000000, 8000000, 9000000, 10000000]);
  for (const values of [
    [0, 5.1],
    [3, 21],
    [10, 20],
    [-7, 12],
    [500],
    [0],
    [],
    [0.12, 0.13],
    [-5],
  ]) {
    const lines = axisLines(values);
    expect(lines.length).toBeGreaterThanOrEqual(4);
    expect(lines.length).toBeLessThanOrEqual(5);
    for (const v of values) {
      expect(lines[0]).toBeLessThanOrEqual(v);
      expect(lines.at(-1)).toBeGreaterThanOrEqual(v);
    }
    expect((lines[1]! - lines[0]!).toExponential(6)).toMatch(/^[125]\.0+e/);
    if (values.every((v) => v >= 0)) expect(lines[0]).toBeGreaterThanOrEqual(0);
  }
});

test('a line breaks where a month has no figure, and ends at the last that has one', () => {
  const { path, end, marks } = lineFigure(months(10, 20, null, 30, 40, null), '원');
  expect(path.match(/M/g)).toHaveLength(2);
  expect(marks.map((m) => m.now)).toEqual([false, false, false, false, true, false]);
  expect(end).toMatchObject({ x: 80, words: '40' });
  expect(marks[2]!.words).toBe('2026.03 없음');
  expect(lineFigure([]).end).toBeUndefined();
});

test('columns of several charts stand on one scale, and hang from zero below it', () => {
  const a = months(100, -50);
  const b = months(300, 20);
  const scale = sharedScale(a, b);
  expect(scale).toEqual({ min: -50, max: 300 });
  const { zero, marks } = columnFigure(a, scale);
  expect(marks[0]!.height).toBeCloseTo((100 / 350) * 100);
  expect(marks[1]).toMatchObject({ below: true, top: zero });
  expect(marks[1]!.top + marks[1]!.height).toBeCloseTo(100);
  expect(columnFigure(months(0, null)).marks.every((m) => m.empty)).toBe(true);
});

test('the longest of bar and mark is the full width', () => {
  expect(rankFigure([{ value: 50, before: 100 }, { value: 25 }])).toEqual({
    zero: 0,
    runs: [
      { from: 0, width: 50, before: 100 },
      { from: 0, width: 25, before: undefined },
    ],
  });
});

test('a bar below zero runs to the left of it, on the scale of all the lists', () => {
  const rows = [{ value: 60, before: -20 }, { value: -40 }];
  expect(rankFigure(rows)).toEqual({
    zero: 40,
    runs: [
      { from: 40, width: 60, before: 20 },
      { from: 0, width: 40, before: undefined },
    ],
  });
  const scale = sharedScale(rows, [{ value: 160 }]);
  expect(scale).toEqual({ min: -40, max: 160 });
  expect(rankFigure(rows, scale).runs[0]).toEqual({ from: 20, width: 30, before: 10 });
});

test('a forecast goes on from the current month, and a target widens the scale', () => {
  const points = months(10, 20, 30, 40).map((p, i) => ({ ...p, forecast: i > 1 }));
  const { path, end, marks, forecast, target, lines } = lineFigure(points, '원', 90);
  expect(marks.map((m) => m.now)).toEqual([false, true, false, false]);
  expect([path, forecast!.path].map((d) => d.match(/[ML]/g)!.join(''))).toEqual(['ML', 'MLL']);
  expect([end!.words, end!.side, forecast!.end.words]).toEqual(['20', 'below', '40']);
  expect(marks[3]!.words).toBe('2026.04 예상 40원');
  expect(target).toMatchObject({ words: '목표 90', full: '목표 90원' });
  expect(lines[0]!.y).toBe(100);
  expect(target!.y).toBeGreaterThanOrEqual(0);
});

test('shares, and the steps from strong to pale, white and grey', () => {
  const parts = splitFigure([600, 200, 100, 60, 38, 1, 1].map((value) => ({ value })));
  expect(parts.map((p) => p.words)).toEqual([
    '60%',
    '20%',
    '10%',
    '6%',
    '4%',
    '1% 미만',
    '1% 미만',
  ]);
  expect(parts.map((p) => p.tone)).toEqual(['1', '2', '3', '4', '5', '6', '6']);
});
