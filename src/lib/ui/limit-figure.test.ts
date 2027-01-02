import { expect, test } from 'vitest';
import { limitFigure, limitTable } from './limit-figure';

const on = (date: string, value: number | null, more = {}) => ({ date, value, ...more });
const limit = { over: 30, words: '한도' };

test('a dot stands at its day, and the limit itself is not over it', () => {
  const times = [on('2026-03-01', 30), on('2026-03-06', 31), on('2026-03-11', 5)];
  const f = limitFigure({ times, limit, unit: '분' });
  expect(f.dots.map((d) => [d.x, d.mark, d.label])).toEqual([
    [0, false, undefined],
    [50, true, '3.6'],
    [100, false, undefined],
  ]);
  expect(f.sizes).toEqual([{ size: 'over', words: '한도 30분 넘음: 1번' }]);
  expect(f.ticks.map((t) => t.words)).toEqual(['3.1', '3.11']);
  expect(limitTable({ times, limit, unit: '분' }).rows.at(-1)).toEqual({
    name: '한도 30분 넘음',
    cells: [{ words: '1번', long: false }],
  });
});

test('with none over it that is said, and there is room over the line', () => {
  const f = limitFigure({ times: [on('2026-03-01', 3)], limit });
  expect(f.sizes[0]!.words).toBe('한도 30 넘음: 없음');
  expect(f.limit!.y).toBeGreaterThan(0);
  expect(f.dots[0]!.x).toBe(50);
  expect(limitFigure({ times: [], limit }).dots).toEqual([]);
});

test('a limit to fall under, a name beside its day, over two years, and what is not known', () => {
  const given = {
    times: [
      on('2026-11-20', 4, { name: '첫눈' }),
      on('2027-02-10', 20),
      on('2027-02-11', null, { known: '5도 미만', reason: '센서 꺼짐' }),
    ],
    limit: { under: 5, words: '최저' },
    unit: '도',
    counted: '일',
  };
  const f = limitFigure(given);
  expect(f.dots[0]!.words).toBe('첫눈 (26.11.20), 4도, 최저 아래');
  expect(f.missing).toBe('정확한 값을 몰라 그리지 않은 1일: 27.2.11 (5도 미만, 센서 꺼짐)');
  expect(f.ticks.map((t) => t.words)).toEqual(['26.11.20', '27.1.1', '27.2.11']);
  expect(limitTable(given).rows.map((r) => r.cells[0]!.words)).toEqual([
    '4도 (최저 아래)',
    '20도',
    '5도 미만, 센서 꺼짐',
    '1일',
  ]);
});

test('above sixty those within the limit stand in tens, and each over it alone', () => {
  const times = Array.from({ length: 80 }, (_, i) =>
    on(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), i % 8 ? 10 : 40),
  );
  const f = limitFigure({ times, limit });
  const over = f.dots.filter((d) => d.mark);
  expect(over).toHaveLength(10);
  expect(over.every((d) => d.size === 'one' && !d.label)).toBe(true);
  expect(f.dots.filter((d) => d.faded)).toHaveLength(7);
  expect(f.sizes.map((s) => s.words)).toEqual(['한도 30 넘음: 10번', '점 하나가 10번']);
});

test('without a limit nothing is over it, in the chart and in the table', () => {
  const times = [on('2026-03-01', 30), on('2026-03-11', 5)];
  const f = limitFigure({ times });
  expect(f.limit).toBeUndefined();
  expect(f.sizes).toEqual([]);
  expect(f.dots.map((d) => [d.mark, d.faded, d.tip])).toEqual([
    [false, false, '3.1\n30'],
    [false, false, '3.11\n5'],
  ]);
  expect(limitTable({ times }).rows).toHaveLength(2);
  expect(limitFigure({ times: [] }).dots).toEqual([]);
});

test('a stretch has the category of its times, and no dot for ten stands for two', () => {
  const times = Array.from({ length: 80 }, (_, i) =>
    on(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), 10, {
      stretch: i < 40 ? '앞' : '뒤',
      category: i < 40 ? 2 : 5,
    }),
  );
  const f = limitFigure({ times, limit });
  expect(f.stretches.map((s) => s.category)).toEqual(['2', '5']);
  expect(f.dots.map((d) => d.category)).toEqual([...'22225555']);
});
