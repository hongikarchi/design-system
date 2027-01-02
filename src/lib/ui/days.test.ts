import { expect, test } from 'vitest';
import { dayKey, dayWords, keepMonth, monthDays, sameDay, turnMonth, turnYear } from './days';

test('a month is whole weeks, four to six of them', () => {
  expect(monthDays('2026-02')).toHaveLength(28);
  expect(monthDays('2026-12')).toHaveLength(35);
  const six = monthDays('2026-08');
  expect(six).toHaveLength(42);
  expect([six[0], six[6], six.at(-1)]).toEqual(['2026-07-26', '2026-08-01', '2026-09-05']);
});

test('a month or a year turned stays between the first and the last month', () => {
  const ends = ['2025-11', '2027-02'] as const;
  expect(['2024-01', '2026-06', '2030-01'].map((m) => keepMonth(m, ...ends))).toEqual(['2025-11', '2026-06', '2027-02']); // prettier-ignore
  expect(turnMonth('2027-01', 1, ...ends)).toBe('2027-02');
  expect(turnMonth('2027-02', 1, ...ends)).toBe('2027-02');
  expect(turnMonth('2031-05', -1, ...ends)).toBe('2027-02');
  expect(turnMonth('2031-05', 1, ...ends)).toBe('2031-05');
  expect([turnYear(2026, 1, ...ends), turnYear(2027, 1, ...ends), turnYear(2031, -1, ...ends)]).toEqual([2027, 2027, 2027]); // prettier-ignore
  expect([turnYear(2026, -1, ...ends), turnYear(2025, -1, ...ends), turnYear(2027, 1)]).toEqual([2025, 2025, 2028]); // prettier-ignore
});

test('the same day of a shorter month is its last day', () => {
  expect(sameDay('2026-12-31', 2)).toBe('2027-02-28');
  expect(sameDay('2027-01-15', -1)).toBe('2026-12-15');
});

test('the keys move a day, a week, to the ends of the week, a month', () => {
  expect(dayKey('2026-12-31', 'ArrowRight')).toBe('2027-01-01');
  expect(dayKey('2026-12-02', 'ArrowUp')).toBe('2026-11-25');
  expect(dayKey('2026-12-16', 'Home')).toBe('2026-12-13');
  expect(dayKey('2026-12-16', 'End')).toBe('2026-12-19');
  expect(dayKey('2026-12-16', 'PageDown')).toBe('2027-01-16');
  expect(dayKey('2026-12-16', 'Enter')).toBeNull();
});

test('a day is read with everything it holds, the names its cell leaves out too', () => {
  expect(
    dayWords('2026-12-10', { names: ['가', '나', '다'], due: 2, late: 1 }, { today: '2026-12-10' }),
  ).toBe('12월 10일 (목), 오늘, 가, 나, 다, 지연 1건, 마감 2건');
  expect(dayWords('2026-12-11')).toBe('12월 11일 (금)');
  expect(
    dayWords('2026-12-10', { names: ['가'], late: 1 }, { today: '2026-12-10', dates: 'numbers' }),
  ).toBe('2026.12.10, 오늘, 가, 지연 1건');
});
