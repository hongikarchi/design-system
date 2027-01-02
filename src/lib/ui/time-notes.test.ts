import { expect, test } from 'vitest';
import { besideNotes, noteFigure, spread } from './time-notes';

/** What the browser makes of the places, with a way of 100 px and a step of 10. */
const px = (at: number[]) =>
  spread(at).map((place) =>
    new Function(
      'clamp',
      'max',
      'min',
      `return ${place.replaceAll('var(--_p)', '1').replaceAll('var(--_step)', '10')}`,
    )(
      (low: number, v: number, high: number) => Math.max(low, Math.min(v, high)),
      Math.max,
      Math.min,
    ),
  );

test('places that are far enough apart stay, others move one step apart and stay inside', () => {
  expect(px([0, 30, 100])).toEqual([0, 30, 100]);
  expect(px([50, 50])).toEqual([45, 55]);
  for (const at of [
    [0, 1, 2, 3],
    [97, 98, 99, 100],
    [5, 50, 51, 52, 90],
  ]) {
    const places = px(at);
    places.forEach((p, i) => i && expect(p - places[i - 1]!).toBeGreaterThanOrEqual(10));
    expect(places[0]).toBeGreaterThanOrEqual(0);
    expect(places.at(-1)).toBeLessThanOrEqual(100);
  }
});

test('notes are numbered by their time; a day stands on its month, one outside the chart is left out', () => {
  const times = ['2026-01', '2026-02', '2026-03'];
  const notes = noteFigure(
    [
      { month: '2026-03', words: '다' },
      { month: '2026-02-17', words: '나' },
      { month: '2025-12', words: '가' },
    ],
    times,
  );
  expect(notes.map((n) => [n.number, n.x, n.words, n.date])).toEqual([
    [1, 50, '나', '2026.02.17'],
    [2, 100, '다', '2026.03'],
  ]);
});

test('words stand right of their numbers, left where that is needed, or nowhere', () => {
  expect(besideNotes([50, 200], [80, 80], 10, [0, 400])).toEqual(['right', 'right']);
  expect(besideNotes([200, 390], [80, 80], 10, [0, 400])).toEqual(['left', 'left']);
  expect(besideNotes([20, 390], [80, 80], 10, [0, 400])).toEqual(['right', 'left']);
  expect(besideNotes([50, 100, 150], [80, 80, 80], 10, [0, 400])).toBeUndefined();
});
