/* grouped-list.ts: the heading closes and opens its group (a head that does not fold is not a button). With
   data-header="sticky" the headings stay at the top while their group passes */
import { $$, on, type El } from '../../dom';
import { wireStickyHead } from '../../sticky-head';

export function wireGroupedList(el: El): void {
  if (el.dataset.header === 'sticky') $$('h3', el).forEach(wireStickyHead);
  on(el, 'click', (e) => {
    const h = e.target.closest('button.ui-grouped-list__head');
    if (!h) return;
    const open = h.getAttribute('aria-expanded') !== 'true';
    h.setAttribute('aria-expanded', String(open));
    h.closest('.ui-grouped-list__group').querySelector('.ui-grouped-list__rows').hidden = !open;
  });
}
