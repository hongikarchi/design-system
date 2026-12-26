/* sort-control.ts: writes the choice on the button and says it as ui-sort. The opening is the shared menu's, wired on the
   same element (wireMenu) */
import { $, on, type El } from '../../dom';

export function wireSortControl(el: El): void {
  on(el, 'ui-pick', (e) => {
    const it = e.detail;
    if (!it || !it.dataset) return;
    el.dataset.value = it.dataset.value;
    $('.ui-sort-control__value', el).textContent = it.textContent;
    el.dispatchEvent(new CustomEvent('ui-sort', { bubbles: true, detail: it.dataset.value }));
  });
}
