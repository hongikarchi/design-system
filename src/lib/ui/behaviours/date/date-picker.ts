/* date-picker.ts: a button that opens a month to pick a day from. The month in its panel is an inline-calendar, wired
   on its own (wireInlineCalendar) */
import { longDay as long } from '../../days';
import { $, on, type El } from '../../dom';
import { datePop } from './date-pop';

export function wireDatePicker(el: El): void {
  const pop = datePop(el, (panel) => {
    const d = $('[aria-pressed="true"]', panel) || $('[data-today]', panel);
    if (d) d.focus();
  });
  if (!pop) return;
  on(pop.panel, 'ui-date', (e) => {
    $('.ui-date-picker__value', el).textContent = long(e.detail.value);
    pop.close();
  });
}
