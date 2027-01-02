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

test('a day between two points stands at its own place, with the number the page gave it', () => {
  const weeks = ['2026-09-07', '2026-09-14', '2026-09-21'];
  const on = (month: string, times = weeks) =>
    noteFigure([{ month, words: '가', number: 5 }], times).map((n) => [n.number, n.x, n.at]);
  expect(on('2026-09-14')).toEqual([[5, 50, 1]]);
  expect(on('2026-09-10')).toEqual([[5, 21.43, 0]]);
  // in the week that the last point begins, and after it
  expect(on('2026-09-27')).toEqual([[5, 100, 2]]);
  expect(on('2026-09-28')).toEqual([]);
  expect(on('2026-09-06')).toEqual([]);
  // a month has no one place among days
  expect(on('2026-09')).toEqual([]);
  expect(on('2026-04-02', ['2026-01', '2026-02', '2026-03'])).toEqual([]);
  expect(on('2026-09-07', ['2026-09-07'])).toEqual([[5, 100, 0]]);
  expect(on('2026-09-08', ['2026-09-07'])).toEqual([]);
});
