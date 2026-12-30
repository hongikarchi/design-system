/* month-picker.ts: steps years and picks a month. The root holds data-year and data-value; without data-year it starts
   at the year of the value or at this one. Says ui-change with { value } (`YYYY-MM`) as its detail.
   data-form="row": one line that goes a month back and forth from data-value, or from this month; with
   data-dates="numbers" the month is written 2026.12 */
import { addMonths, iso, monthTitle, numberDay, pad } from '../../days';
import { $, $$, on, type El } from '../../dom';
import { icon } from '../../icons';
import { firstDraw } from './first-draw';

/** The inside of .ui-month-picker. */
export const yearInner = (year: number, value: string | undefined, now: string): string =>
  `<div class="ui-month-picker__head"><button type="button" class="ui-inline-calendar__step" data-step="-1" aria-label="이전 해">${icon('chevron-left')}</button><b class="ui-tabular">${year}</b><button type="button" class="ui-inline-calendar__step" data-step="1" aria-label="다음 해">${icon('chevron-right')}</button></div><div class="ui-month-picker__grid">${Array.from(
    { length: 12 },
    (_, i) => {
      const v = `${year}-${pad(i + 1)}`;
      return `<button type="button" data-month="${v}" aria-pressed="${v === value}"${v === now ? ' data-now' : ''}>${i + 1}월</button>`;
    },
  ).join('')}</div>`;

const monthWords = (month: string, dates?: string) =>
  dates === 'numbers' ? numberDay(month) : monthTitle(month);
/** The inside of .ui-month-picker[data-form='row']. */
export const monthRowInner = (month: string, dates?: string): string => {
  const turn = (k: number) =>
    `<button type="button" class="ui-button" data-variant="ghost" data-size="m" data-icon="only" data-state="default"${k < 0 ? ' data-flush="start"' : ''} data-step="${k}" aria-label="${k < 0 ? '이전 달' : '다음 달'}">${icon(k < 0 ? 'chevron-left' : 'chevron-right')}</button>`;
  return `${turn(-1)}<b class="ui-month-picker__month" aria-live="polite">${monthWords(month, dates)}</b>${turn(1)}<button type="button" class="ui-button" data-variant="secondary" data-size="s" data-icon="none" data-state="default" data-now>이번 달</button>`;
};

export function wireMonthPicker(
  el: El,
  {
    now,
  }: {
    /** The month marked as this one (`YYYY-MM`); when left out the real one, asked for at every drawing. */
    now?: string;
  } = {},
): void {
  const thisMonth = () => now ?? iso(new Date()).slice(0, 7);
  const tell = (value: string) =>
    el.dispatchEvent(new CustomEvent('ui-change', { bubbles: true, detail: { value } }));
  if (el.dataset.form === 'row') {
    firstDraw(el, () => {
      el.dataset.value ||= thisMonth();
      el.innerHTML = monthRowInner(el.dataset.value, el.dataset.dates);
    });
    on(el, 'click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      const { step } = button.dataset;
      el.dataset.value = step ? addMonths(el.dataset.value!, +step) : thisMonth();
      $('.ui-month-picker__month', el).textContent = monthWords(el.dataset.value, el.dataset.dates);
      tell(el.dataset.value);
    });
    return;
  }
  firstDraw(el, () => {
    el.dataset.year ||= (el.dataset.value || thisMonth()).slice(0, 4);
    el.innerHTML = yearInner(+el.dataset.year, el.dataset.value, thisMonth());
  });
  on(el, 'click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) {
      const y = +el.dataset.year! + +step.dataset.step;
      el.dataset.year = y as any;
      $('.ui-month-picker__head b', el).textContent = y as any;
      $$('[data-month]', el).forEach((b, i) => {
        const v = `${y}-${pad(i + 1)}`;
        b.dataset.month = v;
        b.setAttribute('aria-pressed', String(v === el.dataset.value));
        b.toggleAttribute('data-now', v === thisMonth());
      });
      return;
    }
    const b = e.target.closest('[data-month]');
    if (!b) return;
    el.dataset.value = b.dataset.month;
    $$('[data-month]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    tell(b.dataset.month);
  });
}
