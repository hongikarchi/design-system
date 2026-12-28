import { expect, test } from 'vitest';
import { axisMarks, barPlace, dateSide, place, spanOf, weekends } from './schedule';

const span = { from: '2026-12-01', to: '2026-12-10' };

test('a schedule runs from the first of the month to two weeks past its last end, or as told', () => {
  expect(spanOf(['2026-12-20', '2027-01-02'], { today: '2026-12-10' })).toEqual({
    from: '2026-12-01',
    to: '2027-01-15',
  });
  expect(spanOf([], { today: '2026-12-10' }).to).toBe('2026-12-23');
  expect(spanOf(['2026-12-20'], { ...span, today: '2026-12-10' })).toEqual(span);
});

test('a day is a tenth of ten days, and a bar takes its first and its last day whole', () => {
  expect(place(span, '2026-12-01')).toBe(0);
  expect(place(span, '2026-12-10', 1)).toBe(100);
  expect(barPlace(span, '2026-12-03', '2026-12-04')).toEqual({ x: 20, w: 20, cut: false });
});

test('a bar is held inside what is shown and says that it began before', () => {
  expect(barPlace(span, '2026-11-01', '2026-12-02')).toEqual({ x: 0, w: 20, cut: true });
  expect(barPlace(span, '2026-12-09', '2027-02-01').w).toBe(20);
  expect(barPlace(span, '2026-11-01', '2026-11-05').w).toBe(0);
});

test('the axis names a month with its year and leaves out a day beside today', () => {
  const marks = axisMarks({ from: '2026-12-01', to: '2027-01-02' }, '2026-12-10');
  expect(marks.map((m) => `${m.kind} ${m.words}`)).toEqual([
    'month 2026.12',
    'today 10',
    'day 15',
    'day 22',
    'month 2027.01',
  ]);
});

test('the free days are Saturday with Sunday, or the half that is shown', () => {
  expect(weekends(span)).toHaveLength(1);
  expect(weekends(span)[0]!.x).toBeCloseTo(40);
  expect(weekends(span)[0]!.w).toBeCloseTo(20);
  const from = weekends({ from: '2026-12-06', to: '2026-12-12' });
  expect(from[0]!.x).toBe(0);
  expect(from.map((w) => Math.round(w.w))).toEqual([14, 14]);
});

test('a month gives way to today where it stands just before it', () => {
  const months = (today: string) =>
    axisMarks({ from: '2026-12-01', to: '2027-01-02' }, today).filter((m) => m.kind === 'month');
  expect(months('2026-12-04').map((m) => m.words)).toEqual(['2027.01']);
  expect(months('2026-12-10')[0]).toMatchObject({ words: '2026.12', close: true });
  expect(months('2026-12-20')[0]).not.toHaveProperty('close');
});

test('the date of a bar stands where there is room for it', () => {
  expect(dateSide({ x: 10, w: 40 })).toEqual({ side: 'after', x: 50 });
  expect(dateSide({ x: 60, w: 30 })).toEqual({ side: 'before', x: 60 });
  expect(dateSide({ x: 5, w: 90 })).toEqual({ side: 'inside', x: 95 });
});
