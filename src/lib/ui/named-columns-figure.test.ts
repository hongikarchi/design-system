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
