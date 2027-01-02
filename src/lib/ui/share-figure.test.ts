import { expect, test } from 'vitest';
import { shareFigure, tileRects } from './share-figure';

const amounts = [312, 264, 180, 46, 35, 21, 16, 6];
const parts = (values: (number | null)[]) =>
  values.map((value, i) => ({
    name: `가${i}`,
    value,
    reason: value === null ? '안 옴' : undefined,
  }));

test('the areas are the amounts, and the tiles fill their place', () => {
  const sum = amounts.reduce((all, v) => all + v, 0);
  for (const aspect of [0.8, 2, 4]) {
    const { rects } = tileRects(amounts, aspect);
    rects.forEach((r, i) => expect((r.w * r.h) / 1e4).toBeCloseTo(amounts[i]! / sum, 4));
    expect(Math.max(...rects.map((r) => r.x + r.w))).toBeCloseTo(100, 2);
    expect(Math.max(...rects.map((r) => r.y + r.h))).toBeCloseTo(100, 2);
    /* no thin strips */
    for (const r of rects) {
      const side = (r.w * aspect) / r.h;
      expect(Math.max(side, 1 / side)).toBeLessThan(4);
    }
  }
});

test('a small change of the amounts moves no tile to another place', () => {
  const first = tileRects(amounts, 2);
  for (const by of [0.9, 1.1]) {
    const next = tileRects(
      amounts.map((v, i) => (i % 2 ? v * by : v)),
      2,
      first.cuts,
    );
    expect(next.cuts).toEqual(first.cuts);
    next.rects.forEach((r, i) => {
      expect(Math.abs(r.x - first.rects[i]!.x)).toBeLessThan(6);
      expect(Math.abs(r.y - first.rects[i]!.y)).toBeLessThan(6);
    });
  }
  /* but where the old cuts would make strips, they are made anew */
  const other = [900, 10, 10, 10, 10, 10, 10, 10];
  expect(tileRects(other, 2, first.cuts)).toEqual(tileRects(other, 2));
});

test('the largest is the first, and a part keeps the colour of its place in the order given', () => {
  const { tiles } = shareFigure({ parts: parts([10, 60, 30]), unit: '원' });
  expect(tiles.map((t) => [t.name, t.category, t.share, t.number])).toEqual([
    ['가1', '2', '60%', 1],
    ['가2', '3', '30%', 2],
    ['가0', '1', '10%', 3],
  ]);
});

test('a part keeps its own hue whatever its place', () => {
  const given = parts([10, 60, 30]).map((p, i) => ({
    ...p,
    category: i === 1 ? (1 as const) : undefined,
  }));
  expect(shareFigure({ parts: given }).tiles.map((t) => t.category)).toEqual(['1', '3', '2']);
});

test('past the limit the smallest are one tile, the last, which says what it holds', () => {
  const values = [100, 90, 80, 70, 60, 50, 40, 30, 20, 15, 12, 9, 7, 50];
  const { tiles, table } = shareFigure({ parts: parts(values), unit: '원' });
  expect(tiles).toHaveLength(12);
  expect(tiles.at(-1)).toMatchObject({ name: '그 밖 3개', category: 'rest', amount: '28원' });
  expect(tiles.at(-1)!.said).toContain('가12 7원');
  expect(table.rows).toHaveLength(15);
  expect(shareFigure({ parts: parts(values), limit: 5 }).tiles).toHaveLength(5);
});

test('what is not known is said and is no tile; nothing is named', () => {
  const figure = shareFigure({ parts: parts([995, null, 0, 4]), unit: '원' });
  expect(figure.tiles.map((t) => t.share)).toEqual(['99% 넘음', '1% 미만']);
  expect(figure.none).toEqual(['가2 0원']);
  expect(figure.unknown).toBe('가1 모름: 안 옴 · 몫은 아는 것만으로 셈');
  expect(figure.table.rows.at(-1)!.name).toBe('아는 것의 합계');
  expect(shareFigure({ parts: parts([null]) })).toMatchObject({ tiles: [], unknown: '가0 모름: 안 옴' }); // prettier-ignore
});

test('the mark is said only where its part has a tile', () => {
  const mark = { name: '가1', words: '줄여 볼 것' };
  const figure = shareFigure({ parts: parts([5, 4]), mark });
  expect([figure.mark, figure.tiles[1]!.marked]).toEqual(['줄여 볼 것', true]);
  expect(figure.tiles[1]!.said).toBe('가1 4 (44%)\n줄여 볼 것');
  expect(shareFigure({ parts: parts([5, 0]), mark }).mark).toBeUndefined();
});

test('a part of which only the minimum is known says so in its amount, the shares and the sum', () => {
  const given = (...open: number[]) => ({
    parts: parts([300, 100, 2]).map((p, i) => ({ ...p, atLeast: open.includes(i) })),
    unit: '원',
  });
  const one = shareFigure(given(1));
  expect(one.tiles.map((t) => t.share)).toEqual(['75% 이하', '25% 이상', '1% 미만']);
  expect(one.tiles[1]).toMatchObject({ amount: '100원 이상', said: '가1 100원 이상 (25% 이상)' });
  expect(one.table.rows.at(-1)!.cells[0]!.words).toBe('402원 이상');
  expect(one.unknown).toBeUndefined();
  const two = shareFigure(given(0, 1));
  expect(two.tiles.map((t) => t.share)).toEqual(['75%', '25%', '1% 미만']);
  expect(two.unknown).toBe('몫은 아는 것만으로 셈');
  const rest = shareFigure({ ...given(2), limit: 2 });
  expect(rest.tiles[1]).toMatchObject({ amount: '102원 이상', share: '25% 이상' });
  expect(rest.tiles[1]!.said).toContain('가2 2원 이상');
});

test('shares to one decimal when asked, never a 0 or a 100 that is not true', () => {
  const figure = shareFigure({ parts: parts([9993, 4, 3]), digits: 1 });
  expect(figure.tiles.map((t) => t.share)).toEqual(['99.9%', '0.1% 미만', '0.1% 미만']);
  expect(shareFigure({ parts: parts([2, 1]), digits: 1 }).tiles[0]!.share).toBe('66.7%');
});

test('values that are shares already: no amount in a tile, its words, the list or the table', () => {
  const figure = shareFigure({ parts: parts([60, 30, 6, 4, 0]), amounts: 'none', limit: 3 });
  expect(figure.tiles[0]).toMatchObject({ amount: '', said: '가0 60%', listed: '60%' });
  expect(figure.tiles[2]!.said).toContain('가3 4%');
  expect(figure.none).toEqual(['가4 0%']);
  expect(figure.table.heads).toEqual(['이름', '몫']);
  expect(figure.table.rows.every((r) => r.cells.length === 1)).toBe(true);
});

test('where the share leads the tile and the list leave out the amount, which is still said', () => {
  const parts = [{ name: '가', value: 750000 }, { name: '나', value: 250000 }]; // prettier-ignore
  const { tiles, table } = shareFigure({ parts, unit: '원', lead: 'share' });
  expect(tiles.map((t) => [t.amount, t.share, t.listed])).toEqual([
    ['', '75%', '75%'],
    ['', '25%', '25%'],
  ]);
  expect(tiles[0]!.said).toBe('가 750,000원 (75%)');
  expect(table.rows[0]!.cells[0]!.words).toBe('750,000원');
});
