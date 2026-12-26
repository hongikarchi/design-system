/* time-picker.ts: a listbox of times in a popover */
import { $, $$, on, type El } from '../../dom';
import { rove } from '../../float';
import { datePop } from './date-pop';

export function wireTimePicker(el: El): void {
  const pop = datePop(el, (panel) => {
    const o = $('[aria-selected="true"]', panel) || $('[role=option]', panel);
    o.scrollIntoView({ block: 'center' });
    o.focus();
  });
  if (!pop) return;
  const pick = (o: El) => {
    $$('[role=option]', pop.panel).forEach((x) => x.setAttribute('aria-selected', String(x === o)));
    $('.ui-time-picker__value', el).textContent = o.dataset.time!;
    pop.close();
  };
  on(pop.panel, 'click', (e) => {
    const o = e.target.closest('[role=option]');
    if (o) pick(o);
  });
  on(pop.panel, 'keydown', (e) => {
    rove(pop.panel, '[role=option]', e);
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const o = document.activeElement!.closest('[role=option]') as El | null;
      if (o) pick(o);
    }
  });
}
