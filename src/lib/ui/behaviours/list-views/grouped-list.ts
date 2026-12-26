/* grouped-list.ts: the heading closes and opens its group (a head that does not fold is not a button). With
   data-header="sticky" the headings stay at the top while their group passes. A row's check says that it was pressed
   with `ui-check` (`detail.done` is what is asked for) and changes nothing itself: the page finishes the thing, writes
   aria-busy and aria-disabled while that takes, and aria-pressed when it is done. A row that holds a card
   (aria-controls) opens and closes it */
import { $$, on, type El } from '../../dom';
import { wireStickyHead } from '../../sticky-head';

export function wireGroupedList(el: El): void {
  if (el.dataset.header === 'sticky') $$('h3', el).forEach(wireStickyHead);
  on(el, 'click', (e) => {
    const check = e.target.closest('.ui-grouped-list__check');
    if (check) {
      if (check.getAttribute('aria-disabled') === 'true') return;
      const done = check.getAttribute('aria-pressed') !== 'true';
      check.dispatchEvent(new CustomEvent('ui-check', { bubbles: true, detail: { done } }));
      return;
    }
    const row = e.target.closest('.ui-grouped-list__row[aria-controls]');
    if (row) {
      const open = row.getAttribute('aria-expanded') !== 'true';
      row.setAttribute('aria-expanded', String(open));
      row.parentElement.querySelector('.ui-grouped-list__card').hidden = !open;
      return;
    }
    const h = e.target.closest('button.ui-grouped-list__head');
    if (!h) return;
    const open = h.getAttribute('aria-expanded') !== 'true';
    h.setAttribute('aria-expanded', String(open));
    h.closest('.ui-grouped-list__group').querySelector('.ui-grouped-list__rows').hidden = !open;
  });
}
