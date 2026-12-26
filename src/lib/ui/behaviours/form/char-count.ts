/* char-count.ts: on a .ui-text-area: counts what is typed against its maxlength */
import { $, on, type El } from '../../dom';

export function wireCharCount(el: El): void {
  const area = $('textarea', el),
    out = $('.ui-text-area__count', el),
    max = +area.getAttribute('maxlength')! || 0;
  const sync = () => {
    out.textContent = `${area.value.length} / ${max}`;
    out.dataset.over = String(max > 0 && area.value.length >= max);
  };
  on(area, 'input', sync);
  sync();
}
