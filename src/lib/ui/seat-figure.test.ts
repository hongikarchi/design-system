import { expect, test } from 'vitest';
import { seatFigure } from './seat-figure';

const kinds = (given: Parameters<typeof seatFigure>[0]) => {
  const { fives, beyond } = seatFigure(given);
  const of = (kind: string) => [...fives, ...beyond].flat().filter((k) => k === kind).length;
  return ['taken', 'held', 'free', 'over', 'unknown'].map(of);
};

test('a square a seat, in fives, two fives in a row from 21 seats on', () => {
  expect(kinds({ of: 14, taken: 11, held: 1 })).toEqual([11, 1, 2, 0, 0]);
  const { fives, blocks, said } = seatFigure({ of: 14, taken: 11, held: 1 });
  expect([fives.map((f) => f.length), blocks]).toEqual([[5, 5, 4], 1]);
  expect(said).toEqual(['14자리', '찬 자리 11 (79%)', '잡아 둔 자리 1 (7%)', '빈 자리 2 (14%)']);
  expect(seatFigure({ of: 32, taken: 1 }).blocks).toBe(2);
});

test('more than there are seats: the seats are full, and who has none is said', () => {
  expect(kinds({ of: 14, taken: 15, held: 1 })).toEqual([14, 0, 0, 2, 0]);
  const figure = seatFigure({ of: 14, taken: 15, held: 1 });
  expect(figure.said.at(-1)).toBe('2명 넘침');
  expect(figure.count).toEqual({ taken: '15', of: '14' });
  /* a row of them at most; the words say how many */
  expect(kinds({ of: 14, taken: 50 })[3]).toBe(5);
  expect(seatFigure({ of: 14, taken: 50 }).keys.at(-1)!.name).toBe('36명 넘침');
});

test('not known is no free seat', () => {
  expect(kinds({ of: 10, taken: null })).toEqual([0, 0, 0, 0, 10]);
  const { count, said, table } = seatFigure({ of: 10, taken: null });
  expect([count.taken, said]).toEqual(['모름', ['10자리', '찬 자리 모름']]);
  expect(table.rows[0]).toEqual({ name: '찬 자리', cells: [{ words: '모름', long: false }] });
});

test('above forty seats the counts stand alone', () => {
  expect(seatFigure({ of: 40, taken: 1 }).fives).toHaveLength(8);
  const many = seatFigure({ of: 41, taken: 45 });
  expect([many.fives, many.beyond, many.said.at(-1)]).toEqual([[], [], '4명 넘침']);
});
