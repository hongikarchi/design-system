/* thumbs-rating.ts: one of the two at most. Says ui-rate with "up", "down" or "none" as its detail */
import { $$, on, type El } from '../../dom';

export function wireThumbsRating(el: El): void {
  on(el, 'click', (e) => {
    const b = e.target.closest('.ui-thumbs-rating__btn');
    if (!b) return;
    const was = b.getAttribute('aria-pressed') === 'true';
    $$('.ui-thumbs-rating__btn', el).forEach((x) =>
      x.setAttribute('aria-pressed', String(x === b && !was)),
    );
    el.dispatchEvent(
      new CustomEvent('ui-rate', { bubbles: true, detail: was ? 'none' : b.dataset.k }),
    );
  });
}
