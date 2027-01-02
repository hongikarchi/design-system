import { expect, test } from 'vitest';
import { seatFigure } from './seat-figure';

const kinds = (given: Parameters<typeof seatFigure>[0]) => {
  const { fives, beyond } = seatFigure(given);
  const of = (kind: string) => [...fives, ...beyond].flat().filter((s) => s.kind === kind).length;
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

test('a goal: the free seats up to it and the taken ones past it stand apart, and their counts are of the others', () => {
  const at = (given: Parameters<typeof seatFigure>[0]) => {
    const all = seatFigure(given).fives.flat();
    return ['taken', 'beyond', 'held', 'needed', 'free'].map(
      (kind) => all.filter((s) => s.kind === kind).length,
    );
  };
  expect(at({ of: 14, taken: 5, held: 1, goal: 9 })).toEqual([5, 0, 1, 3, 5]);
  expect(at({ of: 14, taken: 11, held: 1, goal: 8 })).toEqual([8, 3, 1, 0, 2]);
  expect(at({ of: 14, taken: 8, goal: 8 })).toEqual([8, 0, 0, 0, 6]);
  expect(seatFigure({ of: 14, taken: 5, held: 1, goal: 9 }).said).toEqual([
    '14자리',
    '목표 9',
    '찬 자리 5 (36%)',
    '잡아 둔 자리 1 (7%)',
    '빈 자리 8 (57%)',
    '그중 더 필요한 자리 3 (21%)',
  ]);
  const { aim, keys, table } = seatFigure({ of: 14, taken: 11, goal: 8, names: { goal: '개강' } });
  expect([aim, keys.map((k) => `${k.name} ${k.count}`)]).toEqual([
    '개강 8',
    ['찬 자리 11', '그중 목표를 넘은 자리 3', '빈 자리 3'],
  ]);
  expect(table.rows.map((row) => row.name).slice(-2)).toEqual(['개강', '모든 자리']);
});

test('a seat in part fills its square as far, whatever follows it', () => {
  const at = (given: Parameters<typeof seatFigure>[0]) => seatFigure(given).fives.flat();
  const half = at({ of: 14, taken: 11.5 });
  expect([half.length, half[10], half[11]]).toEqual([
    14,
    { kind: 'taken', parts: [] },
    {
      kind: 'free',
      parts: [
        { kind: 'taken', from: 0, to: 50 },
        { kind: 'free', from: 50, to: 100 },
      ],
    },
  ]);
  expect(at({ of: 14, taken: 11.2, held: 0.3 })[11]!.parts).toEqual([
    { kind: 'taken', from: 0, to: 20 },
    { kind: 'held', from: 20, to: 50 },
    { kind: 'free', from: 50, to: 100 },
  ]);
  expect(seatFigure({ of: 14, taken: 11.5 }).said.slice(1)).toEqual([
    '찬 자리 11.5 (82%)',
    '빈 자리 2.5 (18%)',
  ]);
  expect(seatFigure({ of: 14, taken: 14.5 }).beyond).toEqual([
    [
      {
        kind: 'none',
        parts: [
          { kind: 'over', from: 0, to: 50 },
          { kind: 'none', from: 50, to: 100 },
        ],
      },
    ],
  ]);
});
