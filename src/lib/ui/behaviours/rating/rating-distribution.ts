/* rating-distribution.ts: a press on a row keeps only that score; a second press lets go */
import { $$, on, type El } from '../../dom';

export function wireRatingDistribution(el: El): void {
  on(el, 'click', (e) => {
    const r = e.target.closest('.ui-rating-distribution__row');
    if (!r) return;
    const was = r.getAttribute('aria-pressed') === 'true';
    $$('.ui-rating-distribution__row', el).forEach((x) =>
      x.setAttribute('aria-pressed', String(x === r && !was)),
    );
    el.toggleAttribute('data-filtered', !was);
  });
}
