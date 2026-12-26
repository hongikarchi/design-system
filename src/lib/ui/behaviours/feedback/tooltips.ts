/* tooltips.ts: on an element with .ui-tooltip-anchor in it: Escape hides an open tooltip, and one pinned open
   (data-show) lets go once anything is hovered or has the focus. The tooltip itself opens by its style */
import { $$, on, type El } from '../../dom';

export function wireTooltips(el: El): void {
  const unpin = () => $$('[data-show]', el).forEach((t) => t.removeAttribute('data-show'));
  on(el, 'pointerover', (e) => {
    if (e.target.closest('.ui-tooltip-anchor')) unpin();
  });
  on(el, 'focusin', unpin);
  on(el, 'keydown', (e) => {
    if (e.key === 'Escape') {
      const a = e.target.closest('.ui-tooltip-anchor');
      if (a) {
        a.dataset.off = 'true';
        on(a, 'pointerleave', () => delete a.dataset.off, { once: true });
        on(a, 'focusout', () => delete a.dataset.off, { once: true });
      }
    }
  });
}
