/* checkbox.ts: keeps data-checked on the root in step with the native input */
import { $, on, type El } from '../../dom';

export function wireCheckbox(el: El): void {
  const input = $('input', el);
  if (el.dataset.checked === 'indeterminate') input.indeterminate = true;
  on(input, 'change', () => {
    el.dataset.checked = String(input.checked);
  });
}
