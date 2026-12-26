/* week-strip.ts: steps a week and picks a day. Says ui-date with { value } as its detail. The root holds data-start and
   data-value; without data-start it starts at the Sunday before the value or before today */
import { addDays, iso, longDay as long, parseDay as parse, WEEKDAYS as WD } from '../../days';
import { $, $$, on, type El } from '../../dom';
import { icon } from '../../icons';
import { firstDraw } from './first-draw';

/** The inside of .ui-week-strip. */
export function weekInner(
  start: string,
  value: string | undefined,
  { today, events }: { today: string; events: Record<string, string> },
): string {
  return `<button type="button" class="ui-inline-calendar__step" data-step="-7" aria-label="지난 주">${icon('chevron-left')}</button><div class="ui-week-strip__days">${Array.from(
    { length: 7 },
    (_, i) => {
      const s = addDays(start, i),
        d = parse(s);
      return `<button type="button" class="ui-week-strip__day" data-date="${s}" aria-pressed="${s === value}"${s === today ? ' data-today aria-current="date"' : ''}${events[s] ? ' data-dot' : ''} aria-label="${long(s)}"><small>${WD[d.getDay()]}</small><span>${d.getDate()}</span></button>`;
    },
  ).join(
    '',
  )}</div><button type="button" class="ui-inline-calendar__step" data-step="7" aria-label="다음 주">${icon('chevron-right')}</button>`;
}

export function wireWeekStrip(
  el: El,
  {
    today,
    events = {},
  }: {
    /** The day marked as today; when left out the real one, asked for at every drawing. */
    today?: string;
    /** The days that have an event, which get a dot, by day. */
    events?: Record<string, string>;
  } = {},
): void {
  const draw = () => {
    const now = today ?? iso(new Date()),
      day = el.dataset.value || now;
    el.dataset.start ||= addDays(day, -parse(day).getDay());
    el.innerHTML = weekInner(el.dataset.start, el.dataset.value, { today: now, events });
  };
  firstDraw(el, draw);
  on(el, 'click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) {
      el.dataset.start = addDays(el.dataset.start!, +step.dataset.step);
      draw();
      $(`[data-step="${step.dataset.step}"]`, el).focus();
      return;
    }
    const day = e.target.closest('[data-date]');
    if (!day) return;
    el.dataset.value = day.dataset.date;
    $$('[data-date]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === day)));
    el.dispatchEvent(
      new CustomEvent('ui-date', { bubbles: true, detail: { value: day.dataset.date } }),
    );
  });
}
