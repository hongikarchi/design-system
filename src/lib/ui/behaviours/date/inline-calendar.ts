/* inline-calendar.ts: the month grid: its arrows turn the month, a press or the arrow keys go among the days, and a
   press picks one (data-mode="range": the first press starts, the second ends). Says ui-date with { value, from, to }
   as its detail. The root holds data-month, data-value, data-from, data-to, data-dots, which marks the days that
   have an event, and data-dates="numbers", which writes them in figures (2026.12, 04); without data-month it starts at the month of the value, of the start or of today.
   Told ui-draw, it draws itself again from them */
import { $, esc, on, type El } from '../../dom';
import {
  addDays,
  iso,
  longDay as long,
  monthTitle,
  numberDay,
  pad,
  parseDay as parse,
  WEEKDAYS as WD,
} from '../../days';
import { icon } from '../../icons';
import { firstDraw } from './first-draw';

/** The inside of .ui-inline-calendar. */
export const gridHTML = (o: {
  month: string;
  value?: string;
  from?: string;
  to?: string;
  dots?: boolean;
  dates?: string;
  today: string;
  events: Record<string, string>;
}): string => {
  const { today, events } = o;
  const numbers = o.dates === 'numbers';
  const title = numbers ? numberDay(o.month) : monthTitle(o.month);
  const first = parse(o.month + '-01'),
    y = first.getFullYear(),
    m = first.getMonth();
  const start = new Date(y, m, 1 - first.getDay());
  const weeks = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7);
  let days = '';
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const s = iso(d),
      out = d.getMonth() !== m;
    const inRange = o.from && o.to && s >= o.from && s <= o.to;
    const edge = o.from && s === o.from ? 'start' : o.to && s === o.to ? 'end' : '';
    days += `<button type="button" class="ui-inline-calendar__day" data-date="${s}"${out ? ' data-outside' : ''}${s === today ? ' data-today aria-current="date"' : ''}${inRange ? ' data-in' : ''}${edge ? ` data-edge="${edge}"` : ''}${o.dots && events[s] ? ` data-dot title="${esc(events[s])}"` : ''} aria-pressed="${s === o.value || !!edge}" aria-label="${numbers ? numberDay(s) : long(s)}${events[s] && o.dots ? ', ' + esc(events[s]) : ''}"><span>${numbers ? pad(d.getDate()) : d.getDate()}</span></button>`;
  }
  return `<div class="ui-inline-calendar__head"><button type="button" class="ui-inline-calendar__step" data-step="-1" aria-label="이전 달">${icon('chevron-left')}</button><b class="ui-inline-calendar__title">${title}</b><button type="button" class="ui-inline-calendar__step" data-step="1" aria-label="다음 달">${icon('chevron-right')}</button></div>
      <div class="ui-inline-calendar__grid" role="group" aria-label="${title}">${WD.map((w) => `<span class="ui-inline-calendar__wd" aria-hidden="true">${w}</span>`).join('')}${days}</div>`;
};

export function wireInlineCalendar(
  el: El,
  {
    today,
    events = {},
  }: {
    /** The day marked as today; when left out the real one, asked for at every drawing. */
    today?: string;
    /** The events by day, by name (`{ '2026-12-14': '...' }`). */
    events?: Record<string, string>;
  } = {},
): void {
  const draw = () => {
    const now = today ?? iso(new Date());
    el.dataset.month ||= (el.dataset.value || el.dataset.from || now).slice(0, 7);
    el.innerHTML = gridHTML({
      month: el.dataset.month,
      value: el.dataset.value,
      from: el.dataset.from,
      to: el.dataset.to,
      dots: 'dots' in el.dataset,
      dates: el.dataset.dates,
      today: now,
      events,
    });
  };
  firstDraw(el, draw);
  on(el, 'ui-draw', draw);
  on(el, 'click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) {
      const d = parse(el.dataset.month + '-01');
      d.setMonth(d.getMonth() + +step.dataset.step);
      el.dataset.month = iso(d).slice(0, 7);
      draw();
      $(`[data-step="${step.dataset.step}"]`, el).focus();
      return;
    }
    const day = e.target.closest('[data-date]');
    if (!day) return;
    const s = day.dataset.date;
    if (el.dataset.mode === 'range') {
      if (!el.dataset.from || el.dataset.to) {
        el.dataset.from = s;
        delete el.dataset.to;
      } else if (s < el.dataset.from) {
        el.dataset.to = el.dataset.from;
        el.dataset.from = s;
      } else el.dataset.to = s;
    } else el.dataset.value = s;
    if (s.slice(0, 7) !== el.dataset.month) el.dataset.month = s.slice(0, 7);
    draw();
    const again = $(`[data-date="${s}"]`, el);
    if (again) again.focus();
    el.dispatchEvent(
      new CustomEvent('ui-date', {
        bubbles: true,
        detail: { value: el.dataset.value, from: el.dataset.from, to: el.dataset.to },
      }),
    );
  });
  on(el, 'keydown', (e) => {
    const day = e.target.closest('[data-date]'),
      k = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[
        e.key
      ];
    if (!day || !k) return;
    e.preventDefault();
    const s = addDays(day.dataset.date, k);
    if (s.slice(0, 7) !== el.dataset.month) {
      el.dataset.month = s.slice(0, 7);
      draw();
    }
    const t = $(`[data-date="${s}"]`, el);
    if (t) t.focus();
  });
}
