import { expect, test } from 'vitest';
import { beforeAfterFigure, beforeAfterTable } from './before-after-figure';
import { flowFigure, flowTable } from './flow-figure';
import { heatFigure } from './heat-figure';
import { mapFigure, mapTable } from './map-figure';
import { miniLine, miniSquares } from './mini-figure';
import { seatFigure } from './seat-figure';
import { shareFigure } from './share-figure';
import { slopeFigure, slopeTable } from './slope-figure';
import { stackFigure, stackTable } from './stack-figure';
import { swingFigure } from './swing-figure';
import { waterfallFigure } from './waterfall-figure';
import {
  axisLines,
  axisWords,
  columnFigure,
  fullAmount,
  holdStop,
  lineFigure,
  rankFigure,
  sharedScale,
  shortAmount,
  huesOf,
  shareWords,
  splitFigure,
  tableFigure,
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

test('amounts that would read the same on two lines of an axis are in full, the end and the target too', () => {
  const near = lineFigure(months(123450000, 123453000), '원', 123452000);
  expect(near.lines.map((l) => l.words)).toEqual([
    '123,450,000',
    '123,451,000',
    '123,452,000',
    '123,453,000',
  ]);
  expect(near.end!.words).toBe('123,453,000');
  expect(near.target!.words).toBe('목표 123,452,000');
  const short = lineFigure(months(6400000, 9220000), '원', 9000000);
  expect([short.lines[0]!.words, short.end!.words, short.target!.words]).toEqual([
    '600만',
    '922만',
    '목표 900만',
  ]);
});

test('an end or a target never reads as a line that it is not on', () => {
  const near = lineFigure(months(12340000, 12344000), '원', 12343500);
  expect(near.lines.map((l) => l.words)).toEqual([
    '1,234만',
    '1,234.1만',
    '1,234.2만',
    '1,234.3만',
    '1,234.4만',
  ]);
  expect(near.end!.words).toBe('1,234.4만');
  expect(near.target!.words).toBe('목표 12,343,500');
  const { amount } = axisWords([-12344000, -12342000, -12340000]);
  expect([-12344000, -12343000, -12341999].map(amount)).toEqual([
    '−1,234.4만',
    '−1,234.3만',
    '−12,341,999',
  ]);
  // the rounded words stay where they are on the right side of every line
  expect(axisWords([0, 5e6, 1e7]).amount(9224000)).toBe('922만');
  expect(axisWords([0, 5e6, 1e7]).amount(9996000)).toBe('9,996,000');
  const sum = stackFigure({
    parts: [{ name: '가', points: months(12340000, 9996000) }],
  });
  expect(sum.names[0]!.words).toBe('9,996,000');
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

test('whole values have whole lines on the axis', () => {
  const words = (...values: number[]) => lineFigure(months(...values)).lines.map((l) => l.words);
  expect(words(5, 5, 5)).toEqual(['4', '5', '6', '7']);
  expect(words(1)).toEqual(['0', '1', '2', '3']);
  expect(words(0, 0)).toEqual(['0', '1', '2', '3']);
  expect(words(-5, -5)).toEqual(['−6', '−5', '−4', '−3']);
  expect(words(1, 2)).toEqual(['0', '1', '2', '3']);
  // equal amounts that are whole in 만 or 억 are written without a decimal too
  expect(words(1e4, 1e4)).toEqual(['0', '1만', '2만', '3만']);
  expect(words(1e8, 1e8)).toEqual(['0', '1억', '2억', '3억']);
  expect(words(9220000, 9220000).join()).not.toContain('.');
  expect(words(0.5, 0.5).join()).toContain('.'); // not whole themselves
  const { lines } = columnFigure(months(0, 0), { axis: true });
  expect(lines.map((l) => l.words)).toEqual(['0', '1', '2', '3']);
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
  expect(parts.map((p) => p.tone)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
});

test('a part that is not known has no share, and the others share what is known', () => {
  const parts = splitFigure([{ value: 3 }, { value: null }, { value: 1 }]);
  expect(parts.map((p) => [p.share, p.words, p.tone])).toEqual([
    [75, '75%', '1'],
    [0, '', 'none'],
    [25, '25%', '3'],
  ]);
  expect(splitFigure(Array(14).fill({ value: 1 })).at(-1)!.tone).toBe('12');
});

test('a hue is the one given, and no other part gets it by chance', () => {
  const hues = (...given: (number | undefined)[]) =>
    huesOf(given.map((category) => ({ category: category as 1 | undefined }))).map(
      (h) => h.category,
    );
  expect(hues(undefined, undefined, undefined)).toEqual(['1', '2', '3']);
  expect(hues(3, undefined, undefined)).toEqual(['3', '2', '1']);
  expect(hues(undefined, 1, 3, undefined)).toEqual(['2', '1', '3', '4']);
  expect(hues(...Array(13).fill(undefined)).at(-1)).toBe('1');
  const many = hues(12, 1, ...Array(10).fill(undefined));
  expect(new Set(many).size).toBe(12);
  /* 9 is almost 5 */
  expect(hues(9, undefined, undefined, undefined, undefined)).toEqual(['9', '2', '3', '4', '1']);
  /* two hues may share a pattern, two places do not */
  expect(huesOf([{ category: 2 }, { category: 8 }]).map((h) => h.style?.['--_mask'])).toEqual([
    'var(--_whole)',
    'var(--_slanted)',
  ]);
  expect(huesOf([{}])[0]!.style).toBeUndefined();
});

test('with a category on any part of a whole the others get a free hue, unless they have a step', () => {
  const parts = splitFigure([
    { value: 5, category: 2 },
    { value: 3 },
    { value: 1, tone: 6 },
    { value: null },
  ]);
  expect(parts.map((p) => p.category ?? `tone ${p.tone}`)).toEqual([
    '2',
    '3',
    'tone 6',
    'tone none',
  ]);
});

test('the rest is grey: it takes no hue from another part and leaves steps as they are', () => {
  const looks = (...given: ('rest' | 3 | undefined)[]) =>
    splitFigure(given.map((category) => ({ value: 1, category }))).map(
      (p) => p.category ?? `tone ${p.tone}`,
    );
  expect(looks(undefined, undefined, 'rest')).toEqual(['tone 1', 'tone 2', 'rest']);
  expect(looks(3, undefined, 'rest')).toEqual(['3', '2', 'rest']);
  const hues = huesOf([{ category: 3 }, {}, { category: 'rest' }]);
  expect(hues.map((h) => [h.category, h.style?.['--_mask']])).toEqual([
    ['3', 'var(--_whole)'],
    ['2', 'var(--_slanted)'],
    ['rest', undefined],
  ]);
});

test('a share is 0% or 100% only where it is nothing or all', () => {
  const said = (...shares: number[]) => shares.map((s) => shareWords(s));
  expect(said(0, 0.3, 0.5, 99.4, 99.5, 99.99, 100)).toEqual([
    '0%',
    '1% 미만',
    '1%',
    '99%',
    '99% 넘음',
    '99% 넘음',
    '100%',
  ]);
  expect([99.95, 99.94, 0.04].map((s) => shareWords(s, '', 1))).toEqual([
    '99.9% 넘음',
    '99.9%',
    '0.1% 미만',
  ]);
  expect([99.7, 100].map((s) => shareWords(s, ' 이상'))).toEqual(['99.7% 이상', '100%']);
  expect([99.7, 100].map((s) => shareWords(s, ' 이하'))).toEqual(['99.7% 이하', '100% 이하']);
  expect(seatFigure({ of: 300, taken: 299 }).said).toEqual([
    '300자리',
    '찬 자리 299 (99% 넘음)',
    '빈 자리 1 (1% 미만)',
  ]);
});

test('shares to one decimal when asked', () => {
  const words = splitFigure([{ value: 665.6 }, { value: 334 }, { value: 0.4 }], 1);
  expect(words.map((p) => p.words)).toEqual(['66.6%', '33.4%', '0.1% 미만']);
});

test('past twelve months the years stand under the names, with days the months', () => {
  const run = (n: number, from: number) =>
    Array.from({ length: n }, (_, i) => ({
      month: `${2025 + Math.floor((from + i) / 12)}-${String(((from + i) % 12) + 1).padStart(2, '0')}`,
      value: 1,
    }));
  const words = (points: MonthFigure[]) => columnFigure(points).periods.map((p) => p.words);
  expect(words(run(12, 6))).toEqual([]);
  expect(words(run(18, 6))).toEqual(['2025', '2026']);
  expect(words(run(24, 11))).toEqual(['2026', '2027']); // 2025 has one month here, no room for its name
  const days = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01'].map((month) => ({
    month,
    value: 1,
  }));
  expect(words(days)).toEqual(['11월', '12월']);
  const { marks, periods } = lineFigure(days, '원');
  expect(marks[3]).toMatchObject({ name: '1', suffix: '일', words: '2026.12.01 1원' });
  expect(periods.map((p) => p.x)).toEqual([0, 100]);
});

test('two months of one name have their years under them, and two days of one number their months', () => {
  const words = (...given: string[]) =>
    lineFigure(given.map((month) => ({ month, value: 1 }))).periods.map((p) => p.words);
  expect(words('2025-12', '2026-12')).toEqual(['2025', '2026']);
  expect(words('2025-12', '2026-03', '2026-06', '2026-09', '2026-12')).toEqual(['2025', '2026']);
  expect(words('2026-10-15', '2026-11-15', '2026-12-15')).toEqual(['10월', '11월', '12월']);
});

test('a month to come and one that is not finished are marked, and say so', () => {
  const points = months(10, 20, 30, 40).map((p, i) => ({
    ...p,
    unfinished: i === 2,
    forecast: i === 3,
  }));
  const { marks, legend } = columnFigure(points, {}, '원');
  expect(marks.map((m) => m.kind)).toEqual([undefined, undefined, 'unfinished', 'forecast']);
  expect(marks.map((m) => m.now)).toEqual([false, false, true, false]);
  expect(marks.slice(2).map((m) => m.words)).toEqual(['2026.03 진행 중 30원', '2026.04 예상 40원']);
  expect(legend).toEqual([
    { kind: 'unfinished', words: '진행 중' },
    { kind: 'forecast', words: '예상' },
  ]);
  expect(tableFigure(points, '원').rows[2]!.cells[0]!.words).toBe('진행 중 30원');
  expect(columnFigure(months(10, 20)).legend).toEqual([]);
  // a month whose amount is not there has no column to mark
  expect(columnFigure([{ month: '2026-01', value: null, forecast: true }]).legend).toEqual([]);
  const { marks: both } = columnFigure([
    { name: '묘목', points },
    { name: '흙', points: months(1, 2, 3, 4) },
  ]);
  expect(both[3]!.columns!.map((c) => c.kind)).toEqual(['forecast', undefined]);
});

test('several series are one mark a month, and a month one of them lacks is there all the same', () => {
  const { marks, zero } = columnFigure(
    [
      { name: '묘목', points: months(10, 20) },
      { name: '흙', points: months(5, null, -10) },
    ],
    {},
    '원',
  );
  expect(marks.map((m) => m.words)).toEqual([
    '2026.01 묘목 10원, 흙 5원',
    '2026.02 묘목 20원, 흙 없음',
    '2026.03 묘목 없음, 흙 −10원',
  ]);
  expect(marks.map((m) => m.now)).toEqual([false, false, true]);
  expect(marks[2]!.columns!.map((c) => [c.empty, c.below])).toEqual([
    [true, false],
    [false, true],
  ]);
  expect(marks[1]!.columns![0]).toMatchObject({ top: 0, height: zero });
});

test('a value axis widens the scale to its lines, and a month that is not known says why', () => {
  const points = [
    { month: '2026-01', value: 230 },
    { month: '2026-02', value: null, reason: '분실' },
  ];
  const { lines, marks } = columnFigure(points, { axis: true }, '원');
  expect(lines.map((l) => l.words)).toEqual(['0', '100', '200', '300']);
  expect(marks[0]!.height).toBeCloseTo((230 / 300) * 100);
  expect(marks[1]).toMatchObject({ unknown: true, words: '2026.02 모름: 분실' });
});

test('what is known of an amount is said as it is in every chart, before its reason, and is counted in nothing', () => {
  const few = { value: null, known: '3명 미만' };
  const both = { ...few, reason: '적은 수는 가림' };
  const said = '3명 미만, 적은 수는 가림';
  const ten = { name: '가', value: 10 };
  const month = '2026-01';
  const last = (t: { rows: { cells: { words: string; long: boolean }[] }[] }, row = 1, cell = 0) =>
    t.rows[row]!.cells[cell]!;

  const points = [
    { month, ...few },
    { month: '2026-02', ...both },
  ];
  const { marks } = columnFigure(points, {}, '명');
  expect(marks.map((m) => m.words)).toEqual(['2026.01 3명 미만', `2026.02 ${said}`]);
  expect(marks.map((m) => [m.unknown, m.height])).toEqual([[true, 0], [true, 0]]); // prettier-ignore
  const table = tableFigure(points, '명');
  expect([last(table, 0), last(table)]).toEqual([
    { words: '3명 미만', long: false },
    { words: said, long: true },
  ]);
  const series = [{ name: '가', points }];
  expect(columnFigure(series, {}, '명').marks[0]!.tip).toBe('2026.01\n가 3명 미만');

  const parts = [
    { name: '가', points: [{ month, value: 5 }] },
    { name: '나', points: [{ month, ...both }] },
    { name: '다', points: [{ month, value: 1 }] },
  ];
  expect(stackFigure({ parts }).marks[0]!.words).toContain(`합계 모름, 다 1, 나 ${said}`);
  expect(stackFigure({ parts, limit: 2 }).marks[0]!.words).not.toContain('3명 미만');
  expect(last(stackTable({ parts }), 0, 1).words).toBe(said);

  const heat = heatFigure({ columns: ['c'], rows: [{ name: 'r', values: [both] }] });
  expect(heat.rows[0]!.cells[0]).toMatchObject({ words: '3명 미만', said, tone: 'none' });
  expect(last(heat.table.map((r) => ({ rows: [r] }))[0]!, 0).words).toBe(said);

  const steps = [ten, { name: '나', ...both }];
  expect(flowFigure({ steps }).steps[1]).toMatchObject({ count: '3명 미만', words: `나 ${said}` });
  expect(last(flowTable({ steps })).words).toBe(said);
  const fall = waterfallFigure({ whole: ten, steps });
  expect(fall.columns[2]).toMatchObject({ words: '–', note: said, said: `나 ${said}` });
  expect(fall.columns[3]!.said).toBe('남는 돈 20, 나 없이 셈');

  const share = shareFigure({ parts: steps });
  expect(share.unknown).toBe(`나 ${said} · 몫은 아는 것만으로 셈`);
  expect([last(share.table).words, last(share.table, 2).words]).toEqual([said, '10']);
  const swing = swingFigure({ rows: [{ name: '나', ...few }] });
  expect(swing.rows[0]!.right).toMatchObject({
    words: '3명 미만',
    said: '나\n이렇게 하면 3명 미만',
  });
  expect(last(swing.table, 0).words).toBe('3명 미만');
  const seats = seatFigure({ of: 9, taken: null, known: '3명 미만' });
  expect(seats.said).toEqual(['9자리', '찬 자리 3명 미만']);
  expect([seats.count.taken, last(seats.table, 0).words]).toEqual(['3명 미만', '3명 미만']);

  const missing = `정확한 값을 몰라 그리지 않은 1개: 나 (${said})`;
  const x = { name: 'x' };
  const dots = [{ ...both, name: '나', x: 1, y: null }];
  expect(mapFigure({ dots, x, y: x }).missing).toBe(missing);
  expect(last(mapTable({ dots, x, y: x }), 0, 1).words).toBe(said);
  const things = [{ ...both, name: '나', before: 1, after: null }];
  const slope = { things, times: ['4월', '5월'] as [string, string] };
  expect(slopeFigure(slope).missing).toBe(missing);
  expect(last(slopeTable(slope), 0, 1).words).toBe(said);
  const sides = { before: { name: '앞', times: steps }, after: { name: '뒤', times: [ten] } };
  expect(beforeAfterFigure({ ...sides, counted: '개' }).missing).toBe(missing);
  expect(beforeAfterFigure(sides).sides[0]!.average!.amount).toBe('10');
  expect(last(beforeAfterTable(sides), 1, 1).words).toBe(said);

  const mini = [{ month, value: 7 }, ...points, { month: '2026-03', value: null }];
  expect(miniLine(mini, '명').said).toEqual(['2026.01 7명', '3명 미만: 2개', '모르는 값 1개']);
  expect(miniSquares(null, 12, '명', '3명 미만').said).toEqual(['12명 가운데 3명 미만']);
});

test('a point with a name of its own, one of which only the least is known, and what was done', () => {
  const weeks = [
    { month: '2026-09-07', name: '37주', value: 10 },
    { month: '2026-09-14', name: '38주', value: 20, atLeast: true },
  ];
  const { marks, end, periods, room } = lineFigure(weeks, '원');
  expect(marks.map((m) => [m.name, m.suffix, m.words])).toEqual([
    ['37주', '', '37주 (2026.09.07) 10원'],
    ['38주', '', '38주 (2026.09.14) 20원 이상'],
  ]);
  expect(end!.words).toBe('20 이상');
  expect(periods.map((p) => p.words)).toEqual(['9월']);
  expect(room).toBeGreaterThan(2);
  // names that say the month need no month under them
  expect(lineFigure(weeks.map((p) => ({ ...p, name: '9월 2주' }))).periods).toEqual([]);
  const { heads, rows } = tableFigure(weeks, '원', 30, [
    { month: '2026-09-10', words: '문을 엶' },
    { month: '2026-09-14', words: '값을 내림', number: 7 },
  ]);
  expect(heads).toEqual(['때', '값', '표시한 일']);
  expect(rows.map((r) => r.cells.map((c) => c.words))).toEqual([
    ['10원', '1. 문을 엶 (2026.09.10)'],
    ['20원 이상', '7. 값을 내림'],
    ['30원', ''],
  ]);
});

test('a share within its own group, of what is known there; none for the only one of a group', () => {
  const words = splitFigure([
    { value: 62, group: '식비' },
    { value: 38, group: '식비' },
    { value: null, group: '식비' },
    { value: 100, group: '집' },
  ]);
  expect(words.map((p) => p.within)).toEqual([
    '식비 가운데 62%',
    '식비 가운데 38%',
    undefined,
    undefined,
  ]);
});

test('a year says how far the next one is, so that two of them never touch', () => {
  const from = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      month: new Date(Date.UTC(2025, 7 + i, 1)).toISOString().slice(0, 7),
      value: i,
    }));
  const [first, last] = lineFigure(from(14)).periods;
  expect(first).toEqual({ words: '2025', x: 0, room: last!.x });
  expect(last!.room).toBeUndefined();
});

test('in a small card a line has a dot now, at the last one expected and alone between gaps', () => {
  const values = [1, 2, null, 3, null, 4, 5, 6, 7];
  const points = values.map((value, i) => ({ month: `2026-0${i + 1}`, value, forecast: i > 6 }));
  const dots = lineFigure(points).spots.filter((m) => !m.quiet);
  expect(dots.map((m) => m.name)).toEqual(['4', '7', '9']);
});

test('a group of marks keeps one stop of the Tab key when its marks change', () => {
  const mark = (tabIndex: number) => ({ tabIndex, matches: () => false }) as unknown as HTMLElement;
  const at = (marks: HTMLElement[]) => marks.map((m) => (m.tabIndex === 0 ? 1 : 0)).join('');
  const [a, b, c, d] = [mark(0), mark(-1), mark(-1), mark(-1)];
  holdStop([a, b, c]);
  expect(at([a, b, c])).toBe('100');
  holdStop([a, b, c], c);
  expect(at([a, b, c])).toBe('001');
  holdStop([a, b]); // c is gone: the one it starts with
  expect(at([a, b])).toBe('10');
  holdStop([a, b, d], b);
  d.tabIndex = 0; // as React gives the start to another
  a.tabIndex = -1;
  holdStop([a, b, d]);
  expect(at([a, b, d])).toBe('010');
  holdStop([a, d]);
  expect(at([a, d])).toBe('01');
});
