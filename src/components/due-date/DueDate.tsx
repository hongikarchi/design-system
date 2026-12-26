import type { HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/date.css';
import { iso, longDay } from '../../lib/ui/days';
import { dueWords, isDay, type DueWhen } from '../../lib/ui/due';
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
  /** `end` (the default) sets it on the right edge, one under another in a list; `start` stands under a name. */
  align?: 'end' | 'start';
}

export function DueDate({
  date,
  today = iso(new Date()),
  soon,
  when,
  align = 'end',
  children,
  className,
  ...rest
}: DueDateProps) {
  const due = dueWords(date, { today, soon });
  return (
    <time
      className={cx('ui-due-date', className)}
      {...dataProps({ when: when ?? due.when, align })}
      dateTime={date || undefined}
      title={isDay(date) ? longDay(date) : undefined}
      {...rest}
    >
      {children ?? due.words}
    </time>
  );
}
