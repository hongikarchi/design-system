import { expect, test } from 'vitest';
import { countFigure, countTable } from './count-figure';

const drawn = (...values: number[]) => {
  const { rows, note } = countFigure({ groups: values.map((value) => ({ name: '가', value })) });
  return { dots: rows.map((r) => [r.fives.flat().length, r.fives.flat().includes('rest')]), note };
};

test('up to sixty a dot is one, in fives', () => {
  expect(drawn(41, 19)).toEqual({
    dots: [
      [41, false],
      [19, false],
    ],
    note: undefined,
  });
  const { rows, most } = countFigure({ groups: [{ name: '가', value: 12 }] });
  expect([rows[0]!.fives.map((f) => f.length), most]).toEqual([[5, 5, 2], 3]);
});

test('above sixty in all a dot stands for more, a rest is a small one, and it is said', () => {
  expect(drawn(41, 20)).toEqual({
    dots: [
      [5, true],
      [2, false],
    ],
    note: '점 하나가 10명, 작은 점은 10명보다 적음',
  });
  expect(drawn(300, 300, 3).dots[2]).toEqual([1, true]);
  for (const all of [61, 601, 3001, 6001, 30001, 1234567])
    expect(drawn(all).dots[0]![0]).toBeLessThanOrEqual(61);
});

test('nobody, not known and at least are words', () => {
  const groups = [
    { name: '가', value: 0 },
    { name: '나', value: null, known: '3명 미만', reason: '적은 수는 가림' },
    { name: '다', value: null, reason: '분실' },
    { name: '라', value: 7, atLeast: true, change: '지난달보다 2명 많음' },
  ];
  const { rows } = countFigure({ groups });
  expect(rows.map((r) => [r.amount, r.fives.flat().length])).toEqual([
    ['0명', 0],
    ['3명 미만, 적은 수는 가림', 0],
    ['모름: 분실', 0],
    ['7명 이상', 7],
  ]);
  expect(rows[3]!.said).toEqual(['라 7명 이상', '지난달보다 2명 많음']);
  const table = countTable({ groups });
  expect(table.heads).toEqual(['이름', '수', '달라진 만큼']);
  expect(table.rows[1]!.cells[0]).toEqual({ words: '3명 미만, 적은 수는 가림', long: true });
  expect(countTable({ groups: groups.slice(0, 2) }).heads).toHaveLength(2);
});
