/* due.ts: how near a due date is, and the words for it (the part `due-date`). Days are `YYYY-MM-DD`. The part draws the
   words it is given; they are made here, once for its HTML and its React component, because only the page knows which
   day it is today and how many days are soon. No DOM. */
import { parseDay } from './days';

export type DueWhen = 'late' | 'today' | 'soon' | 'later';

/** 1일 지연, 오늘, 내일, 3일 뒤; past the days that are soon, the date itself (1월 12일), with its year where the day
    alone would be read as another year's. */
export const dueWords = (
  date: string,
  { today, soon = 3 }: { today: string; soon?: number },
): { when: DueWhen; words: string } => {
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
