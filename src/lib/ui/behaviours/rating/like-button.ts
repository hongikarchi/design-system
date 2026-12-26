/* like-button.ts: the heart fills and the count moves by one */
import { countShown, countWords } from '../../count-words';
import { $, on, type El } from '../../dom';

export function wireLikeButton(el: El): void {
  on(el, 'click', () => {
    const now = el.getAttribute('aria-pressed') !== 'true',
      c = $('.ui-like-button__count', el);
    el.setAttribute('aria-pressed', String(now));
    if (c) c.innerHTML = countWords(countShown(c) + (now ? 1 : -1));
    el.classList.remove('is-popped');
    void el.offsetWidth;
    if (now) el.classList.add('is-popped');
  });
}
