import { expect, test } from 'vitest';
import { dueWords } from './due';

const at = (date: string, soon?: number) => {
  const { when, words } = dueWords(date, { today: '2026-12-26', soon });
  return `${when} ${words}`;
};

test('late, today, soon and later each have words of their own', () => {
  expect(at('2026-12-25')).toBe('late 1일 지연');
  expect(at('2026-11-26')).toBe('late 30일 지연');
  expect(at('2026-12-26')).toBe('today 오늘');
  expect(at('2026-12-27')).toBe('soon 내일');
  expect(at('2026-12-29')).toBe('soon 3일 뒤');
  expect(at('2026-12-30')).toBe('later 12월 30일');
});

test('the page says how many days are soon', () => {
  expect(at('2027-01-02', 7)).toBe('soon 7일 뒤');
  expect(at('2026-12-27', 0)).toBe('later 12월 27일');
});

test('a date about a year away says its year', () => {
  expect(at('2027-01-12')).toBe('later 1월 12일');
  expect(at('2027-12-26')).toBe('later 2027년 12월 26일');
});
