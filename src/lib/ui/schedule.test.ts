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

test('on an axis of any width no mark stands on another, no month hangs out at its end, and today is always there', () => {
  // the ink of the words in em, without the air: a month's seven signs, two figures, today's with its padding
  const reach = { month: [0, 4.1], day: [0.65, 0.65], today: [1.3, 1.3] };
  const spans = [
    ['2026-12-01', '2026-12-23', '2026-12-10'],
    ['2026-12-01', '2027-01-21', '2026-12-10'],
    ['2026-09-20', '2027-06-30', '2026-12-28'],
    ['2026-01-01', '2028-12-31', '2027-02-04'],
    ['2026-12-05', '2027-02-20', '2027-06-01'],
    ['2026-12-01', '2027-02-02', '2026-12-28'],
  ] as const;
  for (const [from, to, today] of spans) {
    const marks = axisMarks({ from, to }, today);
    for (let em = 4; em <= 200; em += 0.5) {
      const shown = marks.filter((m) => em > m.need).sort((a, b) => a.x - b.x);
      const over = shown.slice(1).filter((m, i) => {
        const before = shown[i]!;
        const end = (before.x / 100) * em + reach[before.kind][1]!;
        return end > (m.x / 100) * em - reach[m.kind][0]!;
      });
      expect(over, `${from} to ${to}, ${em} em`).toEqual([]);
      const out = shown.filter(
        (m) => m.kind === 'month' && (m.x / 100) * em + reach.month[1]! > em,
      );
      expect(out, `${from} to ${to}, ${em} em, the end`).toEqual([]);
      if (today <= to) expect(shown.some((m) => m.kind === 'today')).toBe(true);
      expect(shown.length).toBeGreaterThan(0);
    }
  }
});

test('an axis with room for all shows all, and a narrow one the months that have room', () => {
  const marks = axisMarks({ from: '2026-01-01', to: '2026-12-31' }, '2027-06-01');
  expect(marks.filter((m) => 400 > m.need)).toHaveLength(marks.length);
  const narrow = marks.filter((m) => 30 > m.need);
  expect(narrow[0]!.words).toBe('2026.01');
  expect(narrow.length).toBeGreaterThan(4);
  expect(narrow.every((m) => m.kind === 'month')).toBe(true);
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
  expect(dateSide({ x: 38, w: 40 }, true)).toEqual({ side: 'before', x: 38 }); // the sign needs room too
});
