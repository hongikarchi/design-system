import { expect, test } from 'vitest';
import { ringFigure, ringTable } from './ring-figure';

test('the area goes with the size of the group', () => {
  const { rings, note } = ringFigure({
    groups: [
      { name: '가', of: 100, value: 50 },
      { name: '나', of: 25, value: 5 },
    ],
  });
  expect(rings[0]!.d / rings[1]!.d).toBe(2);
  expect(rings[1]!.said).toEqual(['나', '25명 가운데 5명', '20%']);
  expect(note).toBeUndefined();
});

test('one too small to be read is drawn larger, and that is said', () => {
  const { rings, note } = ringFigure({
    groups: [
      { name: '가', of: 1000, value: 50 },
      { name: '나', of: 9, value: 5 },
      { name: '다', of: 0, value: 0 },
    ],
  });
  expect(rings.map((r) => r.d)).toEqual([8, 3.5, 3.5]);
  expect(note).toBe('실제 크기보다 크게 그린 고리: 나, 다');
  expect(rings[2]!.share).toBeUndefined();
});

test('nearly none and nearly all are not said as none and all', () => {
  const said = (value: number, atLeast = false) =>
    ringFigure({ groups: [{ name: '가', of: 1000, value, atLeast }] }).rings[0]!.said[2];
  expect([0, 1, 999, 1000].map((v) => said(v))).toEqual(['0%', '1% 미만', '99%', '100%']);
  expect([2, 566, 1000].map((v) => said(v, true))).toEqual(['0% 이상', '56% 이상', '100%']);
});

test('not known has no share', () => {
  const groups = [
    { name: '가', of: 30, value: null, known: '3명 미만' },
    { name: '나', of: 30, value: null, reason: '분실' },
  ];
  expect(ringFigure({ groups }).rings.map((r) => r.share)).toEqual([undefined, undefined]);
  const cells = ringTable({ groups }).rows.map((r) => r.cells.map((c) => c.words).join());
  expect(cells[0]).toContain('3명 미만');
  expect(cells[1]).toContain('모름: 분실');
});

test('the marked ring is the first stop and the others are quieter; the largest is not marked by itself', () => {
  const kinds = (mark?: boolean) =>
    ringFigure(
      {
        groups: [
          { name: '가', of: 100, value: 50 },
          { name: '나', of: 25, value: 5, mark },
        ],
      },
      's',
    ).rings.map((r) => [r.part, r.mark, r.faded, r.stop]);
  expect(kinds()).toEqual([
    [1, false, false, true],
    [0.5, false, false, false],
  ]);
  expect(kinds(true)).toEqual([
    [1, false, true, false],
    [0.5, true, false, true],
  ]);
});
