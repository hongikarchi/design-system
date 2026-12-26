/* grouped-list.ts: the heading closes and opens its group (a head that does not fold is not a button). With
   data-header="sticky" the headings stay at the top while their group passes. A row's check says that it was pressed
   with `ui-check` (`detail.done` is what is asked for) and changes nothing itself: the page finishes the thing, writes
   aria-busy and aria-disabled while that takes, and aria-pressed when it is done. Where the finished row then leaves the
   list, the page gives the focus a place, the check of the next row or the list: left alone it falls to the top of the
   page. A row that opens (aria-expanded) shows and hides the card beside it; without one it is the page's to open. A row
   that takes files (data-drop) says with `ui-files` which were dropped on it (`detail.files`) */
import { $$, on, type El } from '../../dom';
import { filesOnRows } from '../../dropped-files';
import { wireStickyHead } from '../../sticky-head';

export function wireGroupedList(el: El): void {
  if (el.dataset.header === 'sticky')
    $$('.ui-grouped-list__group > :is(h2, h3, h4)', el).forEach(wireStickyHead);
  on(el, 'click', (e) => {
    const check = e.target.closest('.ui-grouped-list__check');
    if (check) {
      if (check.getAttribute('aria-disabled') === 'true') return;
      const done = check.getAttribute('aria-pressed') !== 'true';
      check.dispatchEvent(new CustomEvent('ui-check', { bubbles: true, detail: { done } }));
      return;
    }
    const row = e.target.closest('.ui-grouped-list__row[aria-expanded]');
    if (row) {
      const card = row.parentElement.querySelector(':scope > .ui-grouped-list__card');
      if (!card) return;
      const open = row.getAttribute('aria-expanded') !== 'true';
      row.setAttribute('aria-expanded', String(open));
      card.hidden = !open;
      return;
    }
    const h = e.target.closest('button.ui-grouped-list__head');
    if (!h) return;
    const open = h.getAttribute('aria-expanded') !== 'true';
    h.setAttribute('aria-expanded', String(open));
    h.closest('.ui-grouped-list__group').querySelector('.ui-grouped-list__rows').hidden = !open;
  });
  for (const type of ['dragover', 'dragleave', 'drop'])
    on(el, type, (e) => {
      const got = filesOnRows(e, el);
      if (!got) return;
      const { row, files } = got;
      row.dispatchEvent(new CustomEvent('ui-files', { bubbles: true, detail: { files } }));
    });
}
