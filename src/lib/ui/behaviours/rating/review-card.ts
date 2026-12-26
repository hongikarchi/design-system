/* review-card.ts: 더 보기 opens the whole text; 도움이 됨 counts you once */
import { countShown, countWords } from '../../count-words';
import { $, on, type El } from '../../dom';

export function wireReviewCard(el: El): void {
  on(el, 'click', (e) => {
    if (e.target.closest('.ui-review-card__more')) {
      const open = el.toggleAttribute('data-expanded');
      e.target.textContent = open ? '접기' : '더 보기';
    }
    const h = e.target.closest('.ui-review-card__help');
    if (h) {
      const now = h.getAttribute('aria-pressed') !== 'true',
        c = $('.ui-review-card__count', h);
      h.setAttribute('aria-pressed', String(now));
      if (c) c.innerHTML = countWords(countShown(c) + (now ? 1 : -1));
      else {
        // a card drawn before the hidden words: a plain count
        const n = $('span', h);
        n.textContent = (Number(n.textContent) + (now ? 1 : -1)) as any;
      }
    }
  });
}
