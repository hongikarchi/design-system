/* rating-prompt.ts: a star thanks; the cross puts it off: it says ui-dismiss, and the page takes the card away. The
   stars inside are wired on their own (wireStarRating) */
import { $, on, type El } from '../../dom';

export function wireRatingPrompt(el: El): void {
  on(el, 'ui-rate', () => {
    $('.ui-star-rating', el).hidden = true;
    $('.ui-rating-prompt__title', el).hidden = true;
    $('.ui-rating-prompt__thanks', el).hidden = false;
    el.dataset.state = 'thanked';
  });
  const close = $('.ui-rating-prompt__close', el);
  if (close)
    on(close, 'click', () => el.dispatchEvent(new CustomEvent('ui-dismiss', { bubbles: true })));
}
