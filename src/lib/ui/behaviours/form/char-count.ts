/* char-count.ts: on a .ui-text-area: counts what is typed against its maxlength, or alone where it has none */
import { $, on, type El } from '../../dom';

export function wireCharCount(el: El): void {
  const area = $('textarea', el),
    out = $('.ui-text-area__count', el),
    max = +area.getAttribute('maxlength')! || 0;
  const sync = () => {
    out.textContent = max ? `${area.value.length} / ${max}` : `${area.value.length}`;
    out.dataset.over = String(max > 0 && area.value.length >= max);
  };
  on(area, 'input', sync);
  sync();
}
