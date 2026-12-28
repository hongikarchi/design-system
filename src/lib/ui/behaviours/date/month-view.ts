/* month-view.ts: the month of a schedule: its arrows and 오늘 turn the month, a press chooses a day, the keys move
   among the days (days.ts, dayKey). Says ui-date with { value } as its detail. The root holds data-month and
   data-value; without data-month it starts at the month of the value or of today */
import { $, esc, on, type El } from '../../dom';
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
  WEEKDAYS as WD,
  type DayEntry,
  type DayName,
} from '../../days';
import { icon } from '../../icons';
import { firstDraw } from './first-draw';

interface Shown {
  month: string;
  value?: string;
  /** The day marked as today. */
  today: string;
  /** What each day holds, by day. */
  days: Record<string, DayEntry>;
  /** The root's data-ground: on `recessed` the head's buttons are bare, so the chosen day is the one white sheet. */
  ground?: string;
  /** The root's data-dates: on `numbers` the month and the days are written in figures. */
  dates?: string;
}

const viewName = (n: string | DayName) =>
  `<span class="ui-month-view__name"${typeof n === 'object' && n.category != null ? ` data-category="${esc(n.category)}"` : ''}>${typeof n === 'object' && n.icon ? icon(n.icon) : ''}${esc(nameOf(n))}</span>`;

const countMark = (kind: 'late' | 'due', n?: number) =>
  n
    ? `<span class="ui-month-view__count" data-kind="${kind}">${icon(kind === 'late' ? 'alert' : 'clock')}<span class="ui-month-view__word">${kind === 'late' ? '지연' : '마감'}</span>${esc(n)}</span>`
    : '';
const viewDay = (
  s: string,
  at: number,
  stop: string | undefined,
  { month, value, today, days, dates }: Shown,
) => {
  const e = days[s] ?? {},
    names = e.names ?? [],
    more = names.length - NAMES_SHOWN;
  return `<button type="button" class="ui-month-view__day" data-date="${s}"${s.slice(0, 7) !== month ? ' data-outside' : ''}${e.rest || (dates === 'numbers' && at % 7 === 0) ? ' data-rest' : ''}${s === today ? ' data-today aria-current="date"' : ''} aria-pressed="${s === value}" tabindex="${s === stop ? 0 : -1}" aria-label="${esc(dayWords(s, e, { today, dates }))}"><span class="ui-month-view__date">${dateWords(s, dates, at === 0)}</span>${e.rest ? `<span class="ui-month-view__rest">${esc(e.rest)}</span>` : ''}${
    names.length
      ? `<span class="ui-month-view__names">${names
          .slice(0, NAMES_SHOWN)
          .map(viewName)
          .join('')}</span>`
      : ''
  }${e.late || e.due || more > 0 ? `<span class="ui-month-view__counts">${more > 0 ? `<span class="ui-month-view__more">+${more}</span>` : ''}${countMark('late', e.late)}${countMark('due', e.due)}</span>` : ''}</button>`;
};
/** The inside of .ui-month-view. */
export const viewInner = (o: Shown): string => {
  const { month, value, today } = o,
    shown = monthDays(month),
    title = o.dates === 'numbers' ? numberDay(month) : monthTitle(month);
  /* the one day in the tab order: the chosen one, else today, else the first of the month, whichever is shown */
  const stop = [value, today, `${month}-01`].find((s) => s && shown.includes(s));
  /* the button of the basics (topics/basics.ts), at its small size */
  const button = (kind: string, more: string, inside: string) =>
    `<button type="button" class="ui-button" data-variant="${o.ground === 'recessed' ? 'ghost' : 'secondary'}" data-size="s" data-icon="${kind}" data-state="default"${more}>${inside}</button>`;
  const step = (n: number, glyph: string, label: string) =>
    button('only', ` aria-label="${label}" data-step="${n}"`, icon(glyph));
  return `<div class="ui-month-view__head"><h2 class="ui-month-view__title" aria-live="polite">${title}</h2><div class="ui-month-view__steps">${button('none', ' data-now', '오늘')}${step(-1, 'chevron-left', '이전 달')}${step(1, 'chevron-right', '다음 달')}</div></div><div class="ui-month-view__weekdays" aria-hidden="true">${WD.map((w) => `<span>${w}</span>`).join('')}</div><div class="ui-month-view__grid" role="group" aria-label="${title}">${shown.map((s, i) => viewDay(s, i, stop, o)).join('')}</div>`;
};

export function wireMonthView(
  el: El,
  {
    today,
    days = {},
  }: {
    /** The day marked as today, where 오늘 goes; when left out the real one, asked for each time. */
    today?: string;
    /** What each day holds, by day. */
    days?: Record<string, DayEntry>;
  } = {},
): void {
  const now = () => today ?? iso(new Date());
  const draw = (focus?: string) => {
    el.dataset.month ||= (el.dataset.value || now()).slice(0, 7);
    el.innerHTML = viewInner({
      month: el.dataset.month,
      dates: el.dataset.dates,
      value: el.dataset.value,
      today: now(),
      days,
      ground: el.dataset.ground,
    });
    const day = focus && $(`[data-date="${focus}"]`, el);
    if (!day) return;
    $('[data-date][tabindex="0"]', el).tabIndex = -1;
    day.tabIndex = 0;
    day.focus();
  };
  firstDraw(el, draw);
  const choose = (s: string) => {
    el.dataset.value = s;
    el.dataset.month = s.slice(0, 7);
    draw(s);
    el.dispatchEvent(new CustomEvent('ui-date', { bubbles: true, detail: { value: s } }));
  };
  on(el, 'click', (e) => {
    const step = e.target.closest('[data-step]'),
      day = e.target.closest('[data-date]');
    if (step) {
      el.dataset.month = addMonths(el.dataset.month!, +step.dataset.step);
      draw();
      $(`[data-step="${step.dataset.step}"]`, el).focus();
    } else if (e.target.closest('[data-now]')) choose(now());
    else if (day) choose(day.dataset.date);
  });
  on(el, 'keydown', (e) => {
    const day = e.target.closest('[data-date]'),
      to = day && dayKey(day.dataset.date, e.key);
    if (!to) return;
    e.preventDefault();
    el.dataset.month = to.slice(0, 7);
    draw(to);
  });
}
