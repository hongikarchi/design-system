import { expect, test } from 'vitest';
import { stackFigure, stackTable, type StackPart } from './stack-figure';

const month = (i: number) => `2026-${String(i + 1).padStart(2, '0')}`;
const part = (name: string, ...values: (number | null)[]): StackPart => ({
  name,
  points: values.map((value, i) => ({ month: month(i), value })),
});
const namesOf = (parts: StackPart[], more = {}) =>
  stackFigure({ parts, ...more }).names.map((n) => n.name);

test('the one that moves least is at the foot, or the caller says the order', () => {
  const parts = [part('가', 10, 90), part('나', 50, 52), part('다', 20, 40)];
  expect(namesOf(parts)).toEqual(['합계', '가', '다', '나']); // read from the top down
  expect(namesOf(parts, { order: 'given' })).toEqual(['합계', '다', '나', '가']);
  // colour and pattern stay with the part
  expect(stackFigure({ parts }).names.map((n) => n.category)).toEqual([undefined, '1', '3', '2']);
});

test('past the limit the smallest are one layer, and its amount is theirs', () => {
  const parts = Array.from({ length: 8 }, (_, i) => part(`${i}`, 10 * (i + 1), 10 * (i + 1)));
  const { names, marks } = stackFigure({ parts });
  expect(names.map((n) => n.name)).toContain('그 밖 3개');
  expect(names).toHaveLength(7);
  expect(marks[0]!.words).toContain('그 밖 3개 60 (17%)');
  expect(namesOf(parts, { limit: 3 })).toContain('그 밖 6개');
  expect(namesOf(parts, { limit: 99 })).toHaveLength(7);
});

test('a part keeps its own hue, and those gathered stay grey', () => {
  const parts = Array.from({ length: 4 }, (_, i) => part(`${i}`, 10 * (4 - i), 10));
  parts[0]!.category = 2;
  parts[3]!.category = 1;
  const hues = (limit?: number) =>
    Object.fromEntries(stackFigure({ parts, limit }).names.map((n) => [n.name, n.category]));
  expect(hues()).toMatchObject({ 0: '2', 1: '4', 2: '3', 3: '1' });
  expect(hues(3)).toMatchObject({ 0: '2', 1: '1', '그 밖 2개': 'rest' });
});

test('one scale from zero, and the layers stand on one another', () => {
  const { lines, areas, whole } = stackFigure({
    parts: [part('가', 75, 75), part('나', 45, 75)],
  });
  expect(lines[0]).toEqual({ y: 100, words: '0' });
  expect(lines.at(-1)!.y).toBe(0);
  expect(areas.map((a) => a.shape)).toEqual([
    '0% 50%, 100% 50%, 100% 100%, 0% 100%',
    '0% 20%, 100% 0%, 100% 50%, 0% 50%',
  ]);
  expect(whole).toBe('M0 20L100 0');
});

test('a time of which one part is not known is a gap in all layers, with its words', () => {
  const lost = part('가', 1, 1, null, 1, 1);
  lost.points[2]!.reason = '잃어버림';
  const { areas, marks, gaps, whole } = stackFigure({ parts: [lost, part('나', 2, 2, 2, 2, 2)] });
  expect(areas).toHaveLength(4);
  expect(whole.match(/M/g)).toHaveLength(2);
  expect(gaps).toEqual([{ from: 25, to: 75, words: '잃어버림' }]);
  expect(marks[2]).toMatchObject({
    unknown: true,
    words: '2026.03 합계 모름, 나 2, 가 모름: 잃어버림',
  });
});

test('a time missing from one part is not known, and nothing known draws nothing', () => {
  const { marks } = stackFigure({ parts: [part('가', 1, 2), part('나', 1)] });
  expect(marks[1]!.unknown).toBe(true);
  const none = stackFigure({ parts: [part('가', null, null)] });
  expect(none.names).toEqual([]);
  expect(none.marks.filter((m) => m.stop)).toHaveLength(1);
  expect(JSON.stringify(stackFigure({ parts: [] }))).not.toMatch(/NaN|Infinity/);
});

test('the table has every part as given, and the whole', () => {
  const { heads, rows } = stackTable({
    parts: [part('가', 1, null), part('나', 2, 3)],
    unit: '원',
  });
  expect(heads).toEqual(['달', '가', '나', '합계']);
  expect(rows.map((r) => r.cells.map((c) => c.words))).toEqual([
    ['1원', '2원', '3원'],
    ['없음', '3원', '없음'],
  ]);
});
