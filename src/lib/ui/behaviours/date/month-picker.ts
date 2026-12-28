/* month-picker.ts: steps years and picks a month. The root holds data-year and data-value; without data-year it starts
   at the year of the value or at this one. Says ui-change with { value } (`YYYY-MM`) as its detail */
import { iso, pad } from '../../days';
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
    el.dispatchEvent(
      new CustomEvent('ui-change', { bubbles: true, detail: { value: b.dataset.month } }),
    );
  });
}
