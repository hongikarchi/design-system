import { expect, test } from 'vitest';
import { heatFigure, heatStep, type HeatValue } from './heat-figure';

const grid = (values: HeatValue[][], more = {}) =>
  heatFigure({
    columns: values[0]!.map((_, i) => `c${i}`),
    rows: values.map((v, i) => ({ name: `r${i}`, values: v })),
    ...more,
  });
const all = (g: ReturnType<typeof grid>, what: 'tone' | 'words' | 'turn') =>
  g.rows.map((r) => r.cells.map((c) => c[what]));
const sides: [string, string] = ['손해', '이익'];

test('one hue: five even steps from zero to the greatest', () => {
  const g = grid([[0, 19, 20, 50, 79, 80, 100]], { unit: '건' });
  expect(all(g, 'tone')).toEqual([['1', '1', '2', '3', '4', '5', '5']]);
  expect(g.legend.ends).toEqual(['0건', '100건']);
  expect(all(grid([[100, 130]], { min: 100, max: 150 }), 'tone')).toEqual([['1', '4']]);
  expect(all(grid([[0, 0]]), 'tone')).toEqual([['1', '1']]);
});

test('two hues: as deep for as far on both sides, and only zero is the middle', () => {
  const g = grid([[-20, -5, 0, 1, 11, 10]], { sides, unit: '만원' });
  expect(all(g, 'tone')).toEqual([['low-2', 'low-1', 'mid', 'high-1', 'high-2', 'high-1']]);
  expect(all(g, 'words')).toEqual([['−20', '−5', '0', '+1', '+11', '+10']]);
  expect(g.rows[0]!.cells[3]!.said).toBe('+1만원');
  expect(g.legend.ends).toEqual(sides);
  for (const depths of [2, 4])
    expect(all(grid([[0, 0]], { sides, depths }), 'tone')).toEqual([['mid', 'mid']]);
});

test('a line where the sign turns, both sides of a zero, and none beside what is not known', () => {
  const values = [
    [-2, -1, 1],
    [-1, 0, 2],
    [null, 3, 4],
  ];
  expect(all(grid(values, { sides }), 'turn')).toEqual([
    [undefined, 'end below', undefined],
    ['end', 'end below', undefined],
    [undefined, undefined, undefined],
  ]);
  expect(all(grid(values), 'turn').flat().filter(Boolean)).toEqual([]);
});

test('what is not known has no colour and says why, and a missing value is not known', () => {
  const g = grid([[null, { reason: '안 올림' }, 5]]);
  expect(all(g, 'tone')).toEqual([['none', 'none', '5']]);
  expect(all(g, 'words')).toEqual([['모름', '안 올림', '5']]);
  const short = heatFigure({ columns: ['a', 'b'], rows: [{ name: 'r', values: [1] }] });
  expect(all(short, 'words')).toEqual([['1', '모름']]);
});

test('a cell that still runs has its colour and says so, in the legend and the table too', () => {
  const g = grid([[-4, { value: 5, unfinished: true }]], { sides, unit: '만원' });
  expect(g.rows[0]!.cells[1]).toMatchObject({
    tone: 'high-2',
    words: '+5',
    said: '진행 중 +5만원',
    unfinished: true,
  });
  expect(g.rows[0]!.cells[0]).toMatchObject({ turn: 'end', unfinished: false });
  expect(g.legend.unfinished).toBe('진행 중');
  expect(g.table[0]!.cells[1]).toEqual({ words: '진행 중 +5만원', long: false });
  expect(grid([[1]]).legend.unfinished).toBeUndefined();
});

test('the marked cell: its names, its words, and the Tab key; one that is not there marks nothing', () => {
  const values = [
    [1, 2],
    [3, 4],
  ];
  const g = grid(values, { mark: { row: 'r1', column: 'c0', words: '이번 주' } });
  expect(g.heads.map((h) => h.now)).toEqual([true, false]);
  expect(g.rows.map((r) => r.now)).toEqual([false, true]);
  expect(g.rows[1]!.cells[0]).toMatchObject({ now: true, stop: true, said: '3, 이번 주' });
  expect(g.rows[0]!.cells[0]!.stop).toBe(false);
  expect(g.legend.mark).toBe('이번 주');
  const none = grid(values, { mark: { row: 'r1', column: 'x' } });
  expect(none.rows.some((r) => r.now) || none.legend.mark).toBeFalsy();
  expect(none.rows[0]!.cells[0]!.stop).toBe(true);
});

test('the keys stay within the grid', () => {
  const to = (key: string, y = 1, x = 1) => Object.values(heatStep(key, y, x, 2, 4) ?? {});
  expect(to('ArrowRight')).toEqual([1, 2]);
  expect(to('ArrowDown')).toEqual([1, 1]);
  expect(to('ArrowUp')).toEqual([0, 1]);
  expect(to('ArrowLeft', 0, 0)).toEqual([0, 0]);
  expect(to('Home')).toEqual([1, 0]);
  expect(to('End')).toEqual([1, 3]);
  expect(to('a')).toEqual([]);
});

test('more depths a side are even steps, two are the four tones of the theme', () => {
  const tones = (depths?: 2 | 3 | 4) =>
    heatFigure({
      columns: ['a', 'b', 'c', 'd', 'e'],
      rows: [{ name: '가', values: [-100, -40, 0, 20, 70] }],
      sides: ['손해', '이익'],
      depths,
    });
  const of = (g: ReturnType<typeof tones>) => g.rows[0]!.cells.map((c) => [c.tone, c.deep]);
  expect(of(tones()).map(([tone]) => tone)).toEqual(['low-2', 'low-1', 'mid', 'high-1', 'high-2']);
  expect(of(tones(4))).toEqual([['low', 1], ['low', 0.33], ['mid', undefined], ['high', 0], ['high', 0.67]]); // prettier-ignore
  expect(tones(4).legend.steps).toHaveLength(9);
});

test('all amounts in one unit, said once; own words stand for an amount, which is still said', () => {
  const g = heatFigure({
    columns: ['a', 'b', 'c', 'd'],
    rows: [{ name: '가', values: [9220000, 12300, 300, { value: 0, words: '본전' }] }],
    unit: '원',
    amountsIn: '만',
  });
  expect(g.rows[0]!.cells.map((c) => c.words)).toEqual(['922', '1.2', '0.03', '본전']);
  expect([g.legend.ends, g.legend.unit]).toEqual([['0', '922'], '단위 만원']);
  expect(g.rows[0]!.cells[3]!.said).toBe('0원, 본전');
  expect(g.table[0]!.cells[1]!.words).toBe('12,300원');
});

test('a note is said after the amount in the place of the words of the cell', () => {
  const values = [{ value: 0, words: '본전', note: '가게 세만 나옴' }, { value: 3, note: '비' }, { value: null, known: '5 미만' }]; // prettier-ignore
  const g = heatFigure({ columns: ['a', 'b', 'c'], rows: [{ name: '가', values }], unit: '원' });
  expect(g.rows[0]!.cells.map((c) => c.words)).toEqual(['본전', '3', '5 미만']);
  expect(g.rows[0]!.cells.map((c) => c.said)).toEqual(['0원, 가게 세만 나옴', '3원, 비', '5 미만']);
  expect(g.table[0]!.cells.map((c) => c.long)).toEqual([true, true, false]);
});

test('the words under cells by colour alone say only what is true of links', () => {
  const words = (...values: HeatValue[]) =>
    heatFigure({ columns: ['가', '나'], rows: [{ name: '월', values }] }).legend.bare;
  const link = { value: 1, href: '#' };
  expect(words(1, 2)).toEqual([{ words: '칸이 좁아 색만 보임. 칸을 누르거나 가리키면 수가 나옴' }]);
  const hover = {
    words: '칸이 좁아 색만 보임. 칸을 가리키거나 키보드로 옮겨 가면 수가 나옴',
    on: 'hover',
  };
  expect(words(link, link)).toEqual([hover, { words: '칸이 좁아 색만 보임', on: 'touch' }]);
  expect(words(link, 2)).toEqual([
    hover,
    { words: '칸이 좁아 색만 보임. 링크가 아닌 칸은 누르면 수가 나옴', on: 'touch' },
  ]);
});
