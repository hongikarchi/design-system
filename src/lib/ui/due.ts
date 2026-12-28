/* due.ts: how near a due date is, and the words for it (the part `due-date`). Days are `YYYY-MM-DD`. The part draws the
   words it is given; they are made here, once for its HTML and its React component, because only the page knows which
   day it is today and how many days are soon. No DOM. */
import { iso, longDay, numberDay, parseDay } from './days';

export type DueWhen = 'late' | 'today' | 'soon' | 'later';

/** Whether it is a day, `YYYY-MM-DD`, that a calendar has. */
export const isDay = (s: string): boolean => iso(parseDay(s)) === s;

/** The day in full, for the title under the pointer: 12월 30일 (수), or with `dates="numbers"` 2026.12.30, and its time
    where the reader's own is given with it (`2026-12-30T06:30`): 2026.12.30 06:30. Nothing for what is no day. */
export const dueTitle = (date: string, dates?: string): string | undefined => {
  if (dates !== 'numbers') return isDay(date) ? longDay(date) : undefined;
  const [, day = '', time] = /^([\d-]+)(?:[T ](\d\d:\d\d)(?::[\d.]+)?)?$/.exec(date) ?? [];
  return isDay(day) ? [numberDay(day), time].filter(Boolean).join(' ') : undefined;
};

/** 1일 지연, 오늘, 내일, 3일 뒤; past the days that are soon, the date itself (1월 12일), with its year where the day
    alone would be read as another year's. A day is expected, not a time: `2026-12-25T23:00:00Z` is the 26th for a
    reader in Seoul, and only the page knows where it is read. What is no day is given back as it is, `later`, so that
    nothing wrong is said of it. */
export const dueWords = (
  date: string,
  { today, soon = 3 }: { today: string; soon?: number },
): { when: DueWhen; words: string } => {
  if (!isDay(date) || !isDay(today)) return { when: 'later', words: date };
  const due = parseDay(date),
    now = parseDay(today);
  // rounded: a day of a clock change is 23 or 25 hours long
  const days = Math.round((due.getTime() - now.getTime()) / 86400000);
  if (days < 0) return { when: 'late', words: `${-days}일 지연` };
  if (days === 0) return { when: 'today', words: '오늘' };
  if (days <= soon) return { when: 'soon', words: days === 1 ? '내일' : `${days}일 뒤` };
  const words = `${due.getMonth() + 1}월 ${due.getDate()}일`;
  return { when: 'later', words: days > 330 ? `${due.getFullYear()}년 ${words}` : words };
};
