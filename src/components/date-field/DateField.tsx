import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css'; /* .ui-input and .ui-label of the field */
import '../../lib/ui/topics/date.css';
import { pressKeeps } from '../../lib/ui/press-keeps';
import { iso } from '../../lib/ui/days';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { InlineCalendar } from '../inline-calendar/InlineCalendar';
import { ResponsiveModal } from '../responsive-modal/ResponsiveModal';

const WD = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');
type Seg = 'y' | 'm' | 'd';
const SEGS: { seg: Seg; max: number; name: string; empty: string }[] = [
  { seg: 'y', max: 4, name: '년', empty: '연도' },
  { seg: 'm', max: 2, name: '월', empty: '월' },
  { seg: 'd', max: 2, name: '일', empty: '일' },
];
const LIMITS: Record<Seg, [number, number]> = { y: [1900, 2100], m: [1, 12], d: [1, 31] };

const split = (v: string | undefined): Record<Seg, string> => {
  const [y = '', m = '', d = ''] = (v ?? '').split('-');
  return { y, m, d };
};

/** The date the three boxes hold, or why they do not hold one (`null` while a box is not yet full: a year being
    retyped is not an error). */
const check = ({ y, m, d }: Record<Seg, string>): { date?: Date; wrong?: string } | null => {
  const Y = +y,
    M = +m,
    D = +d,
    dt = new Date(Y, M - 1, D);
  if (
    y.length === 4 &&
    M >= 1 &&
    M <= 12 &&
    D >= 1 &&
    dt.getMonth() === M - 1 &&
    dt.getDate() === D
  )
    return { date: dt };
  if (y.length < 4 || !m || !d) return null;
  return { wrong: M < 1 || M > 12 ? '월은 1부터 12까지입니다' : `${M}월에는 ${D}일이 없습니다` };
};

/** 날짜 입력 칸 (Date field): year, month and day in three number boxes, the weekday after them. Registry:
    `date-field` in src/lib/ui/topics/date.ts. The arrow keys up and down step a box round its range, left and right
    move between boxes at their ends, a full box moves on; a date that does not exist marks the field invalid and
    says why in the help line. The button at the well's end opens a calendar for the same date, in a ResponsiveModal; a
    well narrower than 12rem (half a row of a phone) has no room for it and keeps the boxes alone. `inputMode` goes to the boxes, `className` and the root's other attributes to the root. */
export interface DateFieldProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue'
> {
  /** A shown state, for pictures. `error` marks the field invalid, `disabled` disables the boxes. */
  state?: 'default' | 'error' | 'disabled';
  /** `false` leaves the calendar button out: for a date that is known by heart, such as a birthday. */
  calendar?: 'true' | 'false';
  /** What closes the field in place of the calendar button, with `calendar="false"`: a button that opens the page's own
      calendar. With `inputMode="none"` a touch screen shows no keyboard beside that. */
  end?: ReactNode;
  /** An empty box says what goes in it: 연도, 월, 일. */
  placeholders?: boolean;
  /** The name above the field. */
  label?: ReactNode;
  /** The line below the field; a date that does not exist replaces it with what is wrong. */
  helperText?: ReactNode;
  /** The date as `YYYY-MM-DD`. Given, it is controlled; left out, the field keeps its own from `defaultValue`. */
  value?: string;
  defaultValue?: string;
  /** Called with the boxes as `YYYY-MM-DD` (a box may be short or empty while typing). */
  onChange?: (value: string) => void;
}

export function DateField({
  state = 'default',
  calendar = 'true',
  end,
  placeholders = false,
  inputMode = 'numeric',
  label,
  helperText,
  value,
  defaultValue,
  onChange,
  className,
  ...rest
}: DateFieldProps) {
  const [own, setOwn] = useState(defaultValue ?? '');
  const parts = split(value ?? own);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const [press] = useState(() => pressKeeps(true));
  const off = state === 'disabled';
  const labelId = useId();
  const [open, setOpen] = useState(false);
  const days = useRef<HTMLDivElement>(null);
  /* after the sheet has put the focus on its first control: on the chosen day, or on today */
  useEffect(() => {
    if (!open) return;
    const day = (which: string) => days.current?.querySelector<HTMLElement>(which);
    (day('[aria-pressed="true"]') ?? day('[data-today]'))?.focus();
  }, [open]);
  const put = (next: string) => {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };
  const set = (seg: Seg, v: string) =>
    put(`${seg === 'y' ? v : parts.y}-${seg === 'm' ? v : parts.m}-${seg === 'd' ? v : parts.d}`);
  const go = (i: number) => {
    const el = boxes.current[i];
    el?.focus();
    el?.select();
  };
  const found = check(parts);
  const wrong = state === 'error' || Boolean(found?.wrong);
  const invalid = wrong ? { 'aria-invalid': 'true' as const } : {};
  const keys = (i: number, seg: Seg) => (e: KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const k = ({ ArrowUp: 1, ArrowDown: -1 } as Record<string, number>)[e.key];
    if (k) {
      e.preventDefault();
      const [lo, hi] = LIMITS[seg];
      let v = (+el.value || 0) + k;
      if (v > hi) v = lo;
      if (v < lo) v = hi;
      set(seg, seg === 'y' ? String(v) : pad(v));
    } else if (e.key === 'ArrowRight' && el.selectionStart === el.value.length && i < 2) {
      e.preventDefault();
      go(i + 1);
    } else if (e.key === 'ArrowLeft' && el.selectionStart === 0 && i > 0) {
      e.preventDefault();
      go(i - 1);
    } else if (e.key === 'Backspace' && !el.value && i > 0) {
      e.preventDefault();
      boxes.current[i - 1]?.focus();
    }
  };
  const typed = (i: number, seg: Seg, max: number) => (e: ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value.replace(/\D/g, '');
    set(seg, v);
    if (v.length >= max && i < 2) go(i + 1);
  };
  return (
    <div
      className={cx('ui-date-field', className)}
      {...dataProps({ state, calendar: calendar === 'false' ? calendar : undefined })}
      role="group"
      aria-labelledby={label !== undefined ? labelId : undefined}
      {...rest}
    >
      {label !== undefined && (
        <span className="ui-label" id={labelId}>
          {label}
        </span>
      )}
      <div className="ui-input ui-date-field__box" {...invalid}>
        {SEGS.map(({ seg, max, name, empty }, i) => (
          <Fragment key={seg}>
            {i > 0 && <i>.</i>}
            <input
              ref={(el) => {
                boxes.current[i] = el;
              }}
              data-seg={seg}
              inputMode={inputMode}
              maxLength={max}
              value={parts[seg]}
              placeholder={placeholders ? empty : undefined}
              aria-label={name}
              {...invalid}
              disabled={off}
              onChange={typed(i, seg, max)}
              onKeyDown={keys(i, seg)}
              onFocus={(e) => e.currentTarget.select()}
              onBlur={press.blur}
              onPointerDown={press.pointerDown}
              onMouseDown={press.mouseDown}
              onMouseUp={press.mouseUp}
              onDragStart={(e) => e.preventDefault()} // digits dragged into the next box: a wrong date
            />
          </Fragment>
        ))}
        <span className="ui-date-field__wd">
          {found?.date && state !== 'error' ? `(${WD[found.date.getDay()]})` : ''}
        </span>
        {calendar === 'true' && (
          <button
            type="button"
            className="ui-date-field__open"
            aria-haspopup="dialog"
            aria-label="달력 열기"
            disabled={off}
            onClick={() => setOpen(true)}
          >
            {uiIcon('calendar')}
          </button>
        )}
        {end !== undefined && <span className="ui-date-field__end">{end}</span>}
      </div>
      {/* always there, so a screen reader hears the error when it comes */}
      <span className="ui-help" aria-live="polite" {...(wrong ? { 'data-tone': 'error' } : {})}>
        {wrong && uiIcon('alert', 's')}
        {found?.wrong ?? helperText}
      </span>
      <ResponsiveModal
        size="s"
        topLayer
        title={label ?? '날짜'}
        open={open}
        onClose={() => setOpen(false)}
      >
        <InlineCalendar
          ref={days}
          className="ui-date-field__days"
          dots="false"
          dates="numbers"
          defaultValue={found?.date && iso(found.date)}
          onChange={(day) => {
            put(day);
            setOpen(false);
          }}
        />
      </ResponsiveModal>
    </div>
  );
}
