/* filter-chips.ts: chips (and status counts) turn on and off; with data-selection="single" one at a time. aria-pressed
   is the live state; a data-selected written at the start is kept in step with it. Says ui-filter with the values that
   are on (data-value) as its detail */
import { $, $$, on, type El } from '../../dom';

export function wireFilterChips(el: El): void {
  const chips = () => $$('.ui-chip, .ui-status-count', el),
    press = (x: El, v: boolean) => {
      x.setAttribute('aria-pressed', String(v));
      if (x.dataset.selected) x.dataset.selected = String(v);
    },
    clear = $('.ui-filter-chips__clear', el);
  const tell = () => {
    const picked = chips()
      .filter((c) => c.getAttribute('aria-pressed') === 'true')
      .map((c) => c.dataset.value);
    if (clear) clear.hidden = !picked.length;
    el.dispatchEvent(new CustomEvent('ui-filter', { bubbles: true, detail: picked }));
  };
  on(el, 'click', (e) => {
    const c = e.target.closest('.ui-chip, .ui-status-count');
    if (c) {
      const now = c.getAttribute('aria-pressed') !== 'true';
      if (el.dataset.selection === 'single') chips().forEach((x) => press(x, false));
      press(c, now);
      tell();
    } else if (e.target.closest('.ui-filter-chips__clear')) {
      chips().forEach((x) => press(x, false));
      tell();
      chips()[0]!.focus();
    }
  });
}
