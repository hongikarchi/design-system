import { expect, test } from 'vitest';
import { miniBars, miniLine, miniSquares } from './mini-figure';

const of = (...values: (number | null)[]) =>
  values.map((value, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, value }));

test('a line says its first and last known figure, with their times', () => {
  expect(miniLine(of(312, 500, 1064), '회').said).toEqual(['2026.01 312회', '2026.03 1,064회']);
  expect(miniLine(of(7), '회').said).toEqual(['2026.01 7회']);
});

test('what is not known parts the line and its ground, and is said', () => {
  const { line, ground, dot, said } = miniLine(of(1, 2, null, 4, null, 6, 7, null));
  expect(line.match(/M/g)).toHaveLength(3);
  expect(line).toMatch(/M42.86 [\d.]+h0/); // the one that stands alone
  expect(ground.match(/Z/g)).toHaveLength(2);
  expect(dot!.x).toBe(85.71); // the last that is known, not the last place
  expect(said).toEqual(['2026.01 1', '2026.07 7', '모르는 값 3개']);
});

test('values that are nearly equal stay nearly level', () => {
  const ys = [...miniLine(of(1000, 1010)).line.matchAll(/ ([\d.]+)/g)].map((m) => Number(m[1]));
  expect(Math.abs(ys[0]! - ys[1]!)).toBeLessThan(5);
  expect(miniLine(of(5, 5)).dot!.y).toBe(45);
  expect(miniLine(of(0, 0)).dot!.y).toBe(45);
});

test('nothing known draws nothing and says so', () => {
  const line = miniLine(of(null, null));
  expect([line.line, line.ground, line.dot, line.said]).toEqual(['', '', undefined, ['모름']]);
  expect(miniBars(of(null)).said).toEqual(['모름']);
  expect(miniLine([]).said).toEqual([]);
});

test('bars hang under the line at zero; a zero is a bar and the unknown is none', () => {
  const { zero, bars } = miniBars(of(30, 0, null, -10));
  expect(zero).toBe(75);
  expect(bars.map((b) => [b.run, b.below, b.unknown, b.now])).toEqual([
    [75, false, false, false],
    [0, false, false, false],
    [0, false, true, false],
    [25, true, false, true],
  ]);
});

test('squares are never filled for more than there is', () => {
  const filled = (value: number | null, all: number) =>
    miniSquares(value, all).squares.filter(Boolean).length;
  expect([filled(14.9, 20), filled(30, 20), filled(-2, 20), filled(null, 20)]).toEqual([
    14, 20, 0, 0,
  ]);
  expect([12, 20, 40].map((n) => miniSquares(1, n).columns)).toEqual([12, 10, 14]);
  expect(miniSquares(32, 40, '장').said).toEqual(['40장 가운데 32장']);
  expect(miniSquares(null, 40, '장').said).toEqual(['40장 가운데 모름']);
});

test("a point's own words stand in place of its time and amount, also at the ends", () => {
  const [a, b, c] = of(312, null, 1064);
  const given = [a!, { ...b!, words: '2월 쉼' }, { ...c!, words: '3월 1,064명, 잔치' }];
  const { said, marks } = miniLine(given, '명');
  expect(said).toEqual(['2026.01 312명', '3월 1,064명, 잔치', '모르는 값 1개']);
  expect(marks.map((m) => m.words)).toEqual(['2026.01 312명', '2월 쉼', '3월 1,064명, 잔치']);
});
