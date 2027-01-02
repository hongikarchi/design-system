import { expect, test } from 'vitest';
import { namedColumns, namedTable } from './named-columns-figure';

const steps = [
  { name: '1시간 안', value: 1240 },
  { name: '1~6시간', value: 862, mark: true },
  { name: '그 뒤', value: null, known: '5건 미만', reason: '아직 안 셈' },
];

test('the order is the one given, and the marked column keeps its amount and the focus', () => {
  const { columns } = namedColumns(steps, {}, '건');
  expect(columns.map((c) => c.pieces.replaceAll(/[\u200b\u2060]/g, ''))).toEqual(
    steps.map((s) => s.name),
  );
  expect(columns.map((c) => !!c.kept)).toEqual([false, true, false]);
  expect(columns.filter((c) => c.stop)).toHaveLength(1);
  expect(columns[2]!.unknown).toBeTruthy();
  expect(columns[2]!.words).toBe('그 뒤 5건 미만, 아직 안 셈');
});

test('without a mark the greatest keeps its amount, and with an axis none stands over the columns', () => {
  const plain = steps.map(({ name, value }) => ({ name, value }));
  expect(namedColumns(plain, {}, '건').columns.map((c) => !!c.kept)).toEqual([true, false, false]);
  expect(namedColumns(plain, { axis: true }, '건').columns.some((c) => c.amount)).toBe(false);
});

test('the table has every name and amount in full', () => {
  expect(namedTable(steps, '건').rows.map((r) => [r.name, r.cells[0]!.words])).toEqual([
    ['1시간 안', '1,240건'],
    ['1~6시간', '862건'],
    ['그 뒤', '5건 미만, 아직 안 셈'],
  ]);
});

test('the last period is a mark, what still runs is said, and what is known stands in its place', () => {
  const things = [
    { name: '월', value: 18, before: 22 },
    { name: '화', value: 24, before: 19, unfinished: true },
    { name: '수', value: null, known: '3명 미만' },
  ];
  const { columns, legend } = namedColumns(things, {}, '명', '지난주');
  expect(legend.map((l) => l.words)).toEqual(['지난주', '진행 중']);
  expect(columns.map((c) => c.words)).toEqual([
    '월 18명, 지난주 22명',
    '화 진행 중 24명, 지난주 19명',
    columns[2]!.words,
  ]);
  /* no amount in the plot, where it would read as that of a mark */
  expect(columns.map((c) => c.amount)).toEqual([undefined, undefined, undefined]);
  expect(columns.map((c) => c.foot)).toEqual(['18', '24', undefined]);
  const both = namedColumns([{ name: '월', value: null, known: '3명 미만', before: 4 }], {
    axis: true,
  });
  expect([both.feet, both.columns[0]!.foot, both.columns[0]!.known]).toEqual([
    true,
    '3명 미만',
    undefined,
  ]);
  expect(namedColumns(things, { axis: true }).feet).toBe(false);
  expect(columns[2]!.known).toBe('3명 미만');
  expect(namedTable(things, '명', '지난주').heads).toEqual(['이름', '값', '지난주']);
  expect(namedColumns([{ name: '월', value: 1 }]).legend).toEqual([]);
});

test('a larger amount stands around its part, is in the scale and is said before it', () => {
  const things = [
    { name: '가', value: 12, of: 20 },
    { name: '나', value: null, known: '5석 미만', of: 10 },
  ];
  const { columns, legend, feet } = namedColumns(things, {}, '석', undefined, '자리');
  expect(columns.map((c) => c.of!.height)).toEqual([100, 50]);
  expect([columns[0]!.height, columns[0]!.words]).toEqual([60, '가 자리 20석 가운데 12석']);
  expect([feet, columns.map((c) => c.foot), columns[1]!.known]).toEqual([
    true,
    ['12', '5석 미만'],
    undefined,
  ]);
  expect(legend).toEqual([{ kind: 'of', words: '자리' }]);
  const table = namedTable(things, '석', undefined, '자리');
  expect(table.heads).toEqual(['이름', '값', '자리']);
  expect(table.rows[0]!.cells.map((c) => c.words)).toEqual(['12석', '20석']);
});

test('a mark in the colour of its category makes the others light; without a category it is ink', () => {
  const look = (category?: 4) =>
    namedColumns([
      { name: '가', value: 1, mark: 'category', category },
      { name: '나', value: 2, category: 2 },
      { name: '다', value: 3 },
    ]).columns.map((c) => [c.mark, c.quiet]);
  expect(look(4)).toEqual([['category', false], [undefined, true], [undefined, false]]); // prettier-ignore
  expect(look()[0]).toEqual(['true', false]);
});
