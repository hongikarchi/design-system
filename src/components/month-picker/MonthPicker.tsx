import { useState, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/date.css';
import { keepMonth, monthTitle, numberDay, turnMonth, turnYear } from '../../lib/ui/days';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';

const pad = (n: number) => String(n).padStart(2, '0');
const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

/** 월 선택 (Month picker): a year with its twelve months; the arrows step the year, a press chooses a month. As a
    row (`form="row"`) it is the month chosen between two arrows that go to the one before and after, and a button back
    to this month: over what one month holds. Past `min` and `max` no month can be chosen, and the arrows stop there.
    Registry: `month-picker` in src/lib/ui/topics/date.ts. Months are `YYYY-MM`. `className` and the root's attributes
    go to the root. */
export interface MonthPickerProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue'
> {
  /** A shown state, for pictures; on a live screen hover comes from CSS. */
  state?: 'default' | 'hover';
  /** `row`: one line that goes a month back and forth; without a value it stands on this month. */
  form?: 'grid' | 'row';
  /** Of the row: `numbers` writes the month as 2026.12. */
  dates?: 'words' | 'numbers';
  /** The chosen month. Given, it is controlled; left out, the picker keeps its own from `defaultValue`. */
  value?: string;
  defaultValue?: string;
  /** Called with the month pressed. */
  onChange?: (value: string) => void;
  /** The year shown. Given, it is controlled; left out, the picker keeps its own, starting at `defaultYear`, the
      chosen month's year or this month's. */
  year?: number;
  defaultYear?: number;
  /** Called with the year the arrows step to. */
  onYearChange?: (year: number) => void;
  /** The first and the last month that can be chosen. */
  min?: string;
  max?: string;
  /** This month (`YYYY-MM`), marked on the grid; the real one when left out. */
  now?: string;
}

export function MonthPicker({
  state = 'default',
  form = 'grid',
  dates,
  value,
  defaultValue,
  onChange,
  year,
  defaultYear,
  onYearChange,
  min,
  max,
  now = thisMonth(),
  className,
  ...rest
}: MonthPickerProps) {
  const [ownValue, setOwnValue] = useState(defaultValue);
  const chosen = value ?? ownValue;
  const [ownYear, setOwnYear] = useState(
    defaultYear ?? +(chosen ?? keepMonth(now, min, max)).slice(0, 4),
  );
  /* a controlled month set from outside brings its year into view when the year is the picker's own; checked while
     rendering, as InlineCalendar does */
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (year === undefined && value && +value.slice(0, 4) !== ownYear)
      setOwnYear(+value.slice(0, 4));
  }
  const shown = year ?? ownYear;
  /* an arrow with nothing past it is not `disabled`: it keeps the focus of whoever pressed it until there */
  const press = (stop: boolean, go: () => void) => ({
    'aria-disabled': stop || undefined,
    onClick: stop ? undefined : go,
  });
  const step = (k: number) => {
    const to = turnYear(shown, k, min, max);
    return press(to === shown, () => {
      if (year === undefined) setOwnYear(to);
      onYearChange?.(to);
    });
  };
  const choose = (m: string) => {
    if (value === undefined) setOwnValue(m);
    onChange?.(m);
  };
  if (form === 'row') {
    const month = chosen ?? keepMonth(now, min, max);
    const turn = (k: number) => {
      const to = turnMonth(month, k, min, max);
      return (
        <Button
          variant="ghost"
          icon="only"
          flush={k < 0 ? 'start' : 'none'}
          iconContent={uiIcon(k < 0 ? 'chevron-left' : 'chevron-right')}
          data-step={k}
          aria-label={k < 0 ? '이전 달' : '다음 달'}
          {...press(to === month, () => choose(to))}
        />
      );
    };
    return (
      <div
        className={cx('ui-month-picker', className)}
        {...dataProps({
          state,
          form,
          dates: dates === 'numbers' ? dates : undefined,
          value: month,
          min,
          max,
        })}
        role="group"
        aria-label="달"
        {...rest}
      >
        {turn(-1)}
        <b className="ui-month-picker__month" aria-live="polite">
          {dates === 'numbers' ? numberDay(month) : monthTitle(month)}
        </b>
        {turn(1)}
        <Button
          variant="secondary"
          size="s"
          data-now=""
          {...press(keepMonth(now, min, max) !== now, () => choose(now))}
        >
          이번 달
        </Button>
      </div>
    );
  }
  return (
    <div
      className={cx('ui-month-picker', className)}
      {...dataProps({ state, year: String(shown), value: chosen, min, max })}
      {...rest}
    >
      <div className="ui-month-picker__head">
        <button
          type="button"
          className="ui-inline-calendar__step"
          data-step="-1"
          aria-label="이전 해"
          {...step(-1)}
        >
          {uiIcon('chevron-left')}
        </button>
        <b className="ui-tabular">{shown}</b>
        <button
          type="button"
          className="ui-inline-calendar__step"
          data-step="1"
          aria-label="다음 해"
          {...step(1)}
        >
          {uiIcon('chevron-right')}
        </button>
      </div>
      <div className="ui-month-picker__grid">
        {Array.from({ length: 12 }, (_, i) => {
          const m = `${shown}-${pad(i + 1)}`;
          return (
            <button
              key={m}
              type="button"
              data-month={m}
              aria-pressed={m === chosen}
              disabled={keepMonth(m, min, max) !== m}
              {...(m === now ? { 'data-now': '' } : {})}
              onClick={() => choose(m)}
            >
              {i + 1}월
            </button>
          );
        })}
      </div>
    </div>
  );
}
