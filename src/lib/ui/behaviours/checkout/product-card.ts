/* product-card.ts: the heart saves and unsaves. Says ui-save with true or false as its detail */
import { $, on, type El } from '../../dom';

export function wireProductCard(el: El): void {
  const save = $('.ui-product-card__save', el);
  on(save, 'click', () => {
    const now = save.getAttribute('aria-pressed') !== 'true';
    save.setAttribute('aria-pressed', String(now));
    el.dataset.saved = String(now);
    el.dispatchEvent(new CustomEvent('ui-save', { bubbles: true, detail: now }));
  });
}
