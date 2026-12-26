/* diff-view.ts: a file's head folds and opens its lines */
import { on, type El } from '../../dom';

export function wireDiffView(el: El): void {
  on(el, 'click', (e) => {
    const h = e.target.closest('.ui-diff-view__head');
    if (!h) return;
    const open = h.getAttribute('aria-expanded') !== 'true';
    h.setAttribute('aria-expanded', String(open));
    h.nextElementSibling.hidden = !open;
  });
}
