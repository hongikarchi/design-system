/* month-picker.ts: steps years and picks a month. The root holds data-year and data-value */
import { iso, pad } from '../../days';
import { $, $$, on, type El } from '../../dom';

export function wireMonthPicker(
  el: El,
  {
    now = iso(new Date()).slice(0, 7),
  }: {
    /** The month marked as this one (`YYYY-MM`); the real one when left out. */
    now?: string;
  } = {},
): void {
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
        b.toggleAttribute('data-now', v === now);
      });
      return;
    }
    const b = e.target.closest('[data-month]');
    if (!b) return;
    el.dataset.value = b.dataset.month;
    $$('[data-month]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
}
