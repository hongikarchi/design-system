import { expect, test } from 'vitest';
import { waterfallFigure } from './waterfall-figure';

const whole = { name: '들어온 돈', value: 350 };

test('each step begins where the one before ended, and the rest is their sum', () => {
  const { columns, zero } = waterfallFigure({
    whole,
    steps: [
      { name: '가', value: -100 },
      { name: '나', value: 50 },
      { name: '다', value: -125 },
    ],
  });
  expect(columns.map((c) => c.words)).toEqual(['350', '−100', '+50', '−125', '175']);
  expect(columns.slice(1).map((c, i) => c.from === columns[i]!.to)).toEqual([
    true,
    true,
    true,
    true,
  ]);
  expect(columns[1]).toMatchObject({ top: 0, falls: true });
  expect(columns[2]!.falls).toBe(false);
  expect([zero, columns[4]!.top, columns[4]!.run]).toEqual([100, 50, 50]);
});

test('sums of tenths have no crumbs', () => {
  const steps = [0.1, 0.2].map((n) => ({ name: String(n), value: -n }));
  expect(waterfallFigure({ whole: { name: '가', value: 0.3 }, steps }).columns.at(-1)!.words).toBe(
    '0',
  );
});

test('under zero the rest hangs from the line, and the amount stands under it', () => {
  const { columns, zero, hangs } = waterfallFigure({
    whole,
    steps: [{ name: '가', value: -700 }],
    unit: '원',
  });
  expect([zero, hangs]).toEqual([50, true]);
  expect(columns[1]!.under).toBe(false); // it crosses the line: its amount stays over it
  expect(columns[2]).toMatchObject({
    top: 50,
    run: 50,
    falls: true,
    under: true,
    said: '남는 돈 −350원',
  });
});

test('a step that is not known has no height and its reason, and the rest says it is without it', () => {
  const { columns, table } = waterfallFigure({
    whole,
    steps: [
      { name: '전기', value: null, reason: '고지서가 안 옴' },
      { name: '물', value: null },
      { name: '세', value: -50 },
    ],
    unit: '원',
  });
  expect(columns[1]).toMatchObject({ words: '–', empty: true, run: 0, note: '고지서가 안 옴' });
  expect(columns[2]!.said).toBe('물 모름');
  expect(columns[4]).toMatchObject({ words: '300', note: '전기, 물 없이 셈' });
  expect(table.rows[4]!.cells[0]!.words).toBe('300원, 전기, 물 없이 셈');
});

test('a scale it shares never cuts a column', () => {
  const tops = (max: number) => waterfallFigure({ whole, steps: [], max }).columns[0]!.top;
  expect([tops(700), tops(100)]).toEqual([50, 0]);
});

test('how wide its words are: names in two lines, and the longest amount', () => {
  const wide = (name: string, value: number) =>
    Object.values(waterfallFigure({ whole, steps: [{ name, value }] }).vars);
  const [short, long] = [wide('세', -1), wide('함께 일하는 사람들에게', -123456789)];
  expect(long[0]!).toBeGreaterThan(short[0]!);
  expect(long[1]!).toBeGreaterThan(short[1]!);
  expect(wide('함께 일함', -1)[0]!).toBeLessThan(wide('함께일함함', -1)[0]!);
});
