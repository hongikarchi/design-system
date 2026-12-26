/* checklist.ts: the count and the bar follow the ticks; all ticked says so with a sign */
import { $, $$, on, type El } from '../../dom';

export function wireChecklist(el: El): void {
  on(el, 'change', () => {
    const boxes = $$('input[type=checkbox]', el),
      n = boxes.filter((b) => b.checked).length;
    const count = $('[data-count]', el);
    if (!count) return;
    count.textContent = `${n}/${boxes.length}`;
    $('.ui-checklist__bar > i', el).style.width = `${Math.round((n / boxes.length) * 100)}%`;
    $('.ui-checklist__count', el).hidden = n === boxes.length;
    $('.ui-checklist__done', el).hidden = n !== boxes.length;
  });
}
