import { expect, test } from 'vitest';
import { freePlace, type Box } from './amount-place';

const words = { width: 48, height: 14 };
const within: Box = { left: 0, top: -8, right: 260, bottom: 176 };
const line = (...ys: number[]) => ys.map((y, i) => ({ x: i * 18, y }));

test('under a dot whose line comes from below and goes up, right of the line', () => {
  const at = freePlace(line(150, 130, 110, 90, 70, 50, 30), 4, words, within, [])!;
  expect(at.y).toBeGreaterThan(0);
  expect(at.x).toBe(24);
});

test('over a peak, and under it nothing', () => {
  const at = freePlace(line(150, 150, 150, 150, 60, 150, 150), 4, words, within, [])!;
  expect(at.y).toBeLessThan(0);
});

test('clear of the target and of the words at the end', () => {
  const peak = line(150, 150, 150, 150, 60, 150, 150);
  const target = { left: 0, top: 42, right: 180, bottom: 42 };
  const at = freePlace(peak, 4, words, within, [target]);
  expect(at === undefined || at.y >= 0).toBe(true);
  const end = { left: 100, top: 20, right: 150, bottom: 60 };
  expect(72 + freePlace(peak, 4, words, within, [end])!.x + 24).toBeLessThan(100);
});

test('left out where the lines leave no place', () => {
  expect(freePlace(line(20, 150, 20, 150, 85, 20, 150, 20), 4, words, within, [])).toBeUndefined();
});
