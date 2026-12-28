import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/date.css';
import {
  addMonths,
  dateWords,
  dayKey,
  dayWords,
  iso,
  monthDays,
  monthTitle,
  nameOf,
  NAMES_SHOWN,
  numberDay,
  WEEKDAYS,
  type DayEntry,
  type DayName,
} from '../../lib/ui/days';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';

export type { DayEntry, DayName };

/** 월 일정 (Month view): a month that fills its place and says in each day's cell what the day holds: the names of its
    dated things (two, then how many more) and how many pieces of work are late or due. Registry: `month-view` in
    src/lib/ui/topics/date.ts. To pick a date for a field use `InlineCalendar`. What the chosen day holds in full
    stands beside or under it, as the caller's own list.
    One day is in the tab order; the arrow keys move a day or a week, Home and End to the ends of the week, Page Up and
    Page Down a month, and Enter or Space chooses. Days are `YYYY-MM-DD`, months `YYYY-MM`. */
export interface MonthViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** `auto` follows the width it stands in: names where there is room (from 35rem), signs and numbers where there is
      not. `narrow` is always the second. */
  form?: 'auto' | 'narrow';
  /** What the month stands on. `page`: a white box of days. `recessed`: the month lies on the grey itself, with no box,
      only lines between the weeks; the chosen day alone is a small white sheet. So it stands where nothing else is one:
      in an AppFrame with `ground="recessed"` and `sheet="none"`, or in the pane of a SplitView with
      `ground="recessed"` that is not its `sheet`. On a white sheet the chosen day would not be seen. */
  ground?: 'page' | 'recessed';
  /** How many lines a day's name runs to before it is cut, where names are shown. With `two` a week is as high as its
      fullest day. */
  nameLines?: 'one' | 'two';
  /** How high the month is: as its days need, or (`fill`) at least what is left of the column it stands in, shared out
      among the weeks. The column is a flex one that has a height: a SplitPane, an AppFrame's screen. */
  height?: 'content' | 'fill';
  /** `numbers` writes the month as 2026.12 and every day in two figures, the first of a month with its month (01.01); a
      Sunday's figure and a day off's take their colour, but for the days of another month. A screen reader hears
      2026.12.30. */
  dates?: 'words' | 'numbers';
  /** How many names a day shows before it says how many more there are. */
  namesShown?: number;
  /** What each day holds, by day. */
  days?: Record<string, DayEntry>;
  /** The chosen day. Given, it is controlled; left out, the view keeps its own from `defaultValue`. */
  value?: string;
  defaultValue?: string;
  /** Called with the day pressed, or with today when 오늘 is. */
  onChange?: (value: string) => void;
  /** The month shown. Given, it is controlled; left out, the view keeps its own, starting at `defaultMonth`, the
      chosen day's month or today's. */
  month?: string;
  defaultMonth?: string;
  /** Called with the month the steps, the keys or a day of another month lead to. */
  onMonthChange?: (month: string) => void;
  /** Today, marked on the grid; the real today when left out. */
  today?: string;
  /** The words of the two counts, in the project's own language. */
  lateWord?: string;
  dueWord?: string;
  /** What else is pressed in the head, before 오늘 and the steps: a small `Button`, a ghost one on the grey. */
  action?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function MonthView({
  form = 'auto',
  ground = 'page',
  nameLines = 'one',
  height = 'content',
  dates = 'words',
  namesShown = NAMES_SHOWN,
  days = {},
  value,
  defaultValue,
  onChange,
  month,
  defaultMonth,
  onMonthChange,
  today = iso(new Date()),
  lateWord = '지연',
  dueWord = '마감',
  action,
  className,
  ...rest
}: MonthViewProps) {
  const [ownValue, setOwnValue] = useState(defaultValue);
  const chosen = value ?? ownValue;
  const [ownMonth, setOwnMonth] = useState(defaultMonth ?? (chosen ?? today).slice(0, 7));
  /* a day set from outside brings its month into view when the month is the view's own; checked while rendering, as
     React's "store the previous value" pattern */
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (month === undefined && value && value.slice(0, 7) !== ownMonth)
      setOwnMonth(value.slice(0, 7));
  }
  const shown = month ?? ownMonth;
  const cells = monthDays(shown);
  /* the day the keys last reached is the one in the tab order while it is shown */
  const [reached, setReached] = useState<string>();
  const stop = [reached, chosen, today, `${shown}-01`].find((s) => s && cells.includes(s));
  const grid = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${focusNext.current}"]`)?.focus();
    focusNext.current = null;
  });
  const goMonth = (m: string) => {
    if (m === shown) return;
    if (month === undefined) setOwnMonth(m);
    onMonthChange?.(m);
  };
  const reach = (s: string) => {
    focusNext.current = s;
    setReached(s);
    goMonth(s.slice(0, 7));
  };
  const choose = (s: string) => {
    if (value === undefined) setOwnValue(s);
    onChange?.(s);
    reach(s);
  };
  const keys = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const to = dayKey(e.currentTarget.dataset.date!, e.key);
    if (!to) return;
    e.preventDefault();
    /* a day already shown takes the focus at once; one of another month, once that month is drawn */
    const here = grid.current?.querySelector<HTMLButtonElement>(`[data-date="${to}"]`);
    if (here && to.slice(0, 7) === shown) {
      setReached(to);
      here.focus();
    } else reach(to);
  };
  const count = (kind: 'late' | 'due', n = 0) =>
    n > 0 && (
      <span className="ui-month-view__count" data-kind={kind}>
        {uiIcon(kind === 'late' ? 'alert' : 'clock')}
        <span className="ui-month-view__word">{kind === 'late' ? lateWord : dueWord}</span>
        {n}
      </span>
    );
  /* on the grey the chosen day is the one white sheet: the head's buttons are bare */
  const variant = ground === 'recessed' ? 'ghost' : 'secondary';
  const step = (n: number, label: string) => (
    <Button
      variant={variant}
      size="s"
      icon="only"
      iconContent={uiIcon(n < 0 ? 'chevron-left' : 'chevron-right')}
      aria-label={label}
      data-step={n}
      onClick={() => {
        setReached(undefined);
        goMonth(addMonths(shown, n));
      }}
    />
  );
  const numbers = dates === 'numbers';
  const title = numbers ? numberDay(shown) : monthTitle(shown);
  return (
    <div
      className={cx('ui-month-view', className)}
      {...dataProps({
        form,
        ground: ground === 'recessed' ? ground : undefined,
        'name-lines': nameLines === 'two' ? nameLines : undefined,
        height: height === 'fill' ? height : undefined,
        dates: numbers ? dates : undefined,
        month: shown,
        value: chosen,
      })}
      {...rest}
    >
      <div className="ui-month-view__head">
        <h2 className="ui-month-view__title" aria-live="polite">
          {title}
        </h2>
        <div className="ui-month-view__steps">
          {action}
          <Button variant={variant} size="s" data-now="" onClick={() => choose(today)}>
            오늘
          </Button>
          {step(-1, '이전 달')}
          {step(1, '다음 달')}
        </div>
      </div>
      <div className="ui-month-view__weekdays" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div ref={grid} className="ui-month-view__grid" role="group" aria-label={title}>
        {cells.map((s, at) => {
          const entry = days[s] ?? {};
          const names = entry.names ?? [];
          const more = names.length - namesShown;
          return (
            <button
              key={s}
              type="button"
              className="ui-month-view__day"
              data-date={s}
              {...(s.slice(0, 7) !== shown ? { 'data-outside': '' } : {})}
              {...(entry.rest || (numbers && at % 7 === 0) ? { 'data-rest': '' } : {})}
              {...(s === today ? { 'data-today': '', 'aria-current': 'date' as const } : {})}
              aria-pressed={s === chosen}
              tabIndex={s === stop ? 0 : -1}
              aria-label={dayWords(s, entry, { today, lateWord, dueWord, dates })}
              onClick={() => choose(s)}
              onKeyDown={keys}
            >
              <span className="ui-month-view__date">{dateWords(s, dates, at === 0)}</span>
              {entry.rest && <span className="ui-month-view__rest">{entry.rest}</span>}
              {names.length > 0 && (
                <span className="ui-month-view__names">
                  {names.slice(0, namesShown).map((n, i) => (
                    <span
                      key={i}
                      className="ui-month-view__name"
                      {...(typeof n === 'object' && n.category != null
                        ? { 'data-category': String(n.category) }
                        : {})}
                    >
                      {typeof n === 'object' && n.icon && uiIcon(n.icon)}
                      {nameOf(n)}
                    </span>
                  ))}
                </span>
              )}
              {(!!entry.late || !!entry.due || more > 0) && (
                <span className="ui-month-view__counts">
                  {more > 0 && <span className="ui-month-view__more">{`+${more}`}</span>}
                  {count('late', entry.late)}
                  {count('due', entry.due)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
