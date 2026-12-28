import type { CSSProperties, HTMLAttributes, MouseEvent, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/date.css';
import { iso, numberDay } from '../../lib/ui/days';
import { dueWords } from '../../lib/ui/due';
import { cx, dataProps, uiIcon, type Category } from '../../lib/ui/react';
import { axisMarks, barPlace, dateSide, place, spanOf, weekends } from '../../lib/ui/schedule';

/** One row: a piece of work with the day it began and the day it is due. */
export interface ScheduleRow {
  id: string;
  title: string;
  /** What a screen reader calls the row's link or button, where the title alone does not say enough: the title with the
      date and the step (1층 창호 도면, 2026.12.18까지, 검토 중). Begin with the title, which is what is seen. Left out,
      the title. A row that is words alone does not use it. */
  label?: string;
  /** `YYYY-MM-DD`, both. */
  start: string;
  end: string;
  /** How much of it is done, 0 to 1: that much of the bar is filled. */
  done?: number;
  /** The category it belongs to, by its number: the filled part takes its hue. */
  category?: Category;
  /** Before the title: a `StatusTag` with `look="sign"`, a `Tag` with `width="even"`. */
  lead?: ReactNode;
  /** After the title, at the row's end: how many steps (2 / 4). */
  note?: ReactNode;
  /** Where the row leads; without it, and with the schedule's `onOpen`, the title is a button. */
  href?: string;
}
/** A thing that happened on one day, on the row over the bars. */
export interface ScheduleEvent {
  date: string;
  label: string;
}

/** 일정 막대 (Schedule bars): the work that has a due date, a row each, on one axis of days: a bar from its first day to its
    last, filled as far as it is done, with the date it ends; a date that is over has a sign, and is read as such. Weekends are striped and today is a line down all the rows.
    What happened on a day (a release) stands on a row of its own as dots. The day itself is always written 2026.12.30.
    Registry: `schedule-bars` in src/lib/ui/topics/date.ts. */
export interface ScheduleBarsProps extends HTMLAttributes<HTMLDivElement> {
  /** What stands at the start of the axis's line: the heading of the panel and how many there are. */
  heading?: ReactNode;
  rows: ScheduleRow[];
  events?: ScheduleEvent[];
  /** What the row of the events is called (일정 when left out), with its sign before it. */
  eventsLabel?: string;
  eventsIcon?: ReactNode;
  /** The first and the last day shown; from the first of today's month to two weeks past the last end when left out. */
  from?: string;
  to?: string;
  /** Today, `YYYY-MM-DD`; the reader's own day when left out. */
  today?: string;
  /** How many days ahead a date takes the danger colour (0: today and past ones only); left out, as many as a
      DueDate's, so that one day is red in both or in neither. */
  soon?: number;
  /** Called with the id of the row pressed. */
  onOpen?: (id: string, e: MouseEvent<HTMLElement>) => void;
}

/** The place of a mark, and the least width of the axis with room for it. */
const markAt = (x: number, need: number) => ({ '--_x': `${x}%`, '--_need': need }) as CSSProperties;
const at = (x: number, w?: number) =>
  ({ '--_x': `${x}%`, ...(w === undefined ? {} : { '--_w': `${w}%` }) }) as CSSProperties;

export function ScheduleBars({
  heading,
  rows,
  events = [],
  eventsLabel = '일정',
  eventsIcon,
  from,
  to,
  today = iso(new Date()),
  soon,
  onOpen,
  className,
  ...rest
}: ScheduleBarsProps) {
  const span = spanOf(
    rows.map((r) => r.end),
    { from, to, today },
  );
  const now = place(span, today, 0.5);
  const shown = events.map((e) => ({ ...e, x: place(span, e.date, 0.5) }));
  const dots = shown.filter((e) => e.x >= 0 && e.x <= 100).sort((a, b) => a.x - b.x);
  return (
    <div className={cx('ui-schedule-bars', className)} {...rest}>
      <div className="ui-schedule-bars__head">
        <div className="ui-schedule-bars__heading">{heading}</div>
        <div className="ui-schedule-bars__axis" aria-hidden="true">
          {axisMarks(span, today).map((m) => (
            <span
              key={`${m.kind}${m.x}`}
              data-kind={m.kind}
              data-close={m.close && ''}
              style={markAt(m.x, m.need)}
            >
              {m.words}
            </span>
          ))}
        </div>
      </div>
      <div className="ui-schedule-bars__body">
        <div className="ui-schedule-bars__ground" aria-hidden="true">
          <div className="ui-schedule-bars__days">
            {weekends(span).map((w) => (
              <i key={w.x} className="ui-schedule-bars__weekend" style={at(w.x, w.w)} />
            ))}
            {now >= 0 && now <= 100 && <i className="ui-schedule-bars__now" style={at(now)} />}
          </div>
        </div>
        <ul className="ui-schedule-bars__list">
          {dots.length > 0 && (
            <li className="ui-schedule-bars__row" data-kind="events">
              <span className="ui-schedule-bars__label">
                {eventsIcon}
                <span className="ui-schedule-bars__title">{eventsLabel}</span>
              </span>
              <span className="ui-schedule-bars__lane">
                {dots.map((e, i) => {
                  const room = (dots[i + 1]?.x ?? 100) - e.x;
                  const words =
                    room > 14 ? 'after' : e.x - (dots[i - 1]?.x ?? 0) > 14 ? 'before' : 'none';
                  return (
                    <span
                      key={`${e.date}${e.label}`}
                      className="ui-schedule-bars__event"
                      data-words={words}
                      style={at(e.x)}
                      title={`${e.label} ${numberDay(e.date)}`}
                    >
                      <span className="ui-schedule-bars__name">{e.label}</span>
                      <span className="ui-vh"> {numberDay(e.date)}</span>
                    </span>
                  );
                })}
              </span>
            </li>
          )}
          {rows.map((r) => {
            const b = barPlace(span, r.start, r.end);
            const over = r.end < today;
            const date = dateSide(b, over);
            const title = { className: 'ui-schedule-bars__title', children: r.title };
            return (
              <li
                key={r.id}
                className="ui-schedule-bars__row"
                {...dataProps({ category: r.category == null ? undefined : String(r.category) })}
              >
                <span className="ui-schedule-bars__label">
                  {r.lead}
                  {r.href !== undefined ? (
                    <a
                      {...title}
                      aria-label={r.label}
                      href={r.href}
                      onClick={(e) => onOpen?.(r.id, e)}
                    />
                  ) : onOpen ? (
                    <button
                      type="button"
                      {...title}
                      aria-label={r.label}
                      onClick={(e) => onOpen(r.id, e)}
                    />
                  ) : (
                    <span {...title} />
                  )}
                  {r.note != null && <span className="ui-schedule-bars__note">{r.note}</span>}
                </span>
                <span className="ui-schedule-bars__lane">
                  <i
                    className="ui-schedule-bars__bar"
                    aria-hidden="true"
                    data-cut={b.cut ? '' : undefined}
                    data-done={r.done ? '' : undefined}
                    style={{ ...at(b.x, b.w), '--_at': `${(r.done ?? 0) * 100}%` } as CSSProperties}
                  />
                  <time
                    className="ui-schedule-bars__end"
                    dateTime={r.end}
                    data-near={dueWords(r.end, { today, soon }).when !== 'later' ? '' : undefined}
                    data-side={date.side}
                    style={at(date.x)}
                  >
                    <span className="ui-vh">{numberDay(r.start)}부터 </span>
                    {over && uiIcon('alert')}
                    {numberDay(r.end)}
                    {over && <span className="ui-vh"> 지남</span>}
                  </time>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
