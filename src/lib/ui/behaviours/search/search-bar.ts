/* search-bar.ts: the cross shows while there is text; the cross and Escape clear the field, which says input as if it
   had been typed */
import { $, on, type El } from '../../dom';

export function wireSearchBar(el: El): void {
  const input = $('input', el),
    clear = $('.ui-search-bar__clear', el);
  const sync = () => {
    clear.hidden = !input.value || input.disabled;
  };
  const wipe = () => {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  };
  on(input, 'input', sync);
  on(clear, 'click', wipe);
  on(input, 'keydown', (e) => {
    if (e.key === 'Escape' && input.value && !e.defaultPrevented) {
      e.preventDefault();
      e.stopPropagation();
      wipe();
    }
  });
  sync();
}
