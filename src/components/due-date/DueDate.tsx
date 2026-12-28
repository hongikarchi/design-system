import type { HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/date.css';
import { iso, numberDay } from '../../lib/ui/days';
import { dueTitle, dueWords, isDay, type DueWhen } from '../../lib/ui/due';
import { cx, dataProps } from '../../lib/ui/react';

/** 마감일 (Due date): how near a due date is, in one short line: 1일 지연, 오늘, 내일, 1월 12일. Registry: `due-date` in
    src/lib/ui/topics/date.ts. The words come from the date (lib/ui/due.ts); a page that counts in its own way, without
    holidays, gives `when` and the words itself. */
export interface DueDateProps extends HTMLAttributes<HTMLTimeElement> {
  /** The day it is due, `YYYY-MM-DD`: a day, not a time. A timestamp is made into the reader's day by the page; given
      as it is, it is shown as it is. */
  date: string;
  /** Today, `YYYY-MM-DD`, where the server says which day it is; the reader's own day when left out. */
  today?: string;
  /** Up to how many days away is soon. */
  soon?: number;
  /** Given with the words as children, nothing is worked out. */
  when?: DueWhen;
  /** `words` (the default) says how near it is: 1일 지연, 오늘, 1월 12일. `numbers` always writes the day itself, 2026.12.30,
      so that dates under each other line up; from `soon` days ahead on it is in the danger colour, and how near it is
      is read before it. The title under the pointer has the same form. */
  dates?: 'words' | 'numbers';
  /** `end` (the default) sets it on the right edge, one under another in a list; `start` stands under a name. */
  align?: 'end' | 'start';
}

export function DueDate({
  date,
  today = iso(new Date()),
  soon,
  when,
  align = 'end',
  dates = 'words',
  children,
  className,
  ...rest
}: DueDateProps) {
  const due = dueWords(date, { today, soon });
  return (
    <time
      className={cx('ui-due-date', className)}
      {...dataProps({
        when: when ?? due.when,
        align,
        dates: dates === 'numbers' ? dates : undefined,
      })}
      dateTime={date || undefined}
      title={dueTitle(date, dates)}
      {...rest}
    >
      {children ??
        (dates === 'numbers' && isDay(date) ? (
          <>
            {due.when !== 'later' && <span className="ui-vh">{due.words}, </span>}
            {numberDay(date)}
          </>
        ) : (
          due.words
        ))}
    </time>
  );
}
