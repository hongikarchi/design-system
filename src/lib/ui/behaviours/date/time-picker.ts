/* time-picker.ts: a listbox of times in a popover. Says ui-change with { value } (`14:30`) as its detail */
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
    el.dispatchEvent(
      new CustomEvent('ui-change', { bubbles: true, detail: { value: o.dataset.time } }),
    );
  };
  on(pop.panel, 'click', (e) => {
    const o = e.target.closest('[role=option]');
    if (o) pick(o);
  });
  on(pop.panel, 'keydown', (e) => {
    rove(pop.panel, '[role=option]', e);
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const o = e.target.closest('[role=option]');
      if (o) pick(o);
    }
  });
}
