/* remember-me.ts: keeps data-checked on the root in step with the box, and the note under it, which says what the
   choice means */
import { $, on, type El } from '../../dom';

export function wireRememberMe(
  el: El,
  {
    notes,
  }: {
    /** What the box means, not ticked and ticked: the product's own fact. Left out, the note stays as it is written. */
    notes?: Record<'false' | 'true', string>;
  } = {},
): void {
  const input = $('input', el),
    note = $('.ui-remember-me__note', el);
  on(input, 'change', () => {
    const checked = String(input.checked) as 'false' | 'true';
    el.dataset.checked = checked;
    if (notes) note.textContent = notes[checked];
  });
}
