/* add-to-cart.ts: the button becomes a quantity; taking the last one away brings the button back. Says ui-change with
   the quantity as its detail. The root holds data-state ("added" shows the quantity) and data-max (9) */
import { $, $$, on, type El } from '../../dom';
import { icon } from '../../icons';

export function wireAddToCart(el: El): void {
  const b = $('.ui-add-to-cart__button', el),
    box = $('.ui-add-to-cart__qty', el),
    [minus, plus] = $$('button', box) as [El, El],
    input = $('input', box);
  const max = +el.dataset.max! || 9;
  let n = el.dataset.state === 'added' ? +input.value || 1 : 0;
  const show = () => {
    if (el.dataset.state !== 'disabled') el.dataset.state = n ? 'added' : 'default';
    input.value = n || 1;
    minus.innerHTML = icon(n > 1 ? 'minus' : 'trash');
    minus.setAttribute('aria-label', n > 1 ? '하나 빼기' : '장바구니에서 빼기');
    plus.disabled = n >= max;
  };
  const set = (v: number, focus?: El | null) => {
    n = Math.max(0, Math.min(max, v));
    show();
    if (focus) focus.focus();
    el.dispatchEvent(new CustomEvent('ui-change', { bubbles: true, detail: n }));
  };
  on(b, 'click', () => set(1, plus));
  on(plus, 'click', () => set(n + 1));
  on(minus, 'click', () => set(n - 1, n - 1 ? null : b));
  show();
}
