/* cart-item.ts: the quantity sets the line price (data-price is the price of one); the cross removes the row and leaves
   a way back. Says ui-change with { qty, price } as its detail. The quantity is a number stepper, wired on its own
   (wireNumberStepper) */
import { $, on, type El } from '../../dom';
import { won } from './won';

export function wireCartItem(el: El): void {
  const price = +el.dataset.price! || 0,
    out = $('.ui-cart-item__price', el),
    input = $('.ui-cart-item__qty input', el);
  const sync = () => {
    if (el.dataset.state === 'sold-out') return;
    const n = +input.value || 1;
    out.textContent = won(price * n);
    el.dispatchEvent(
      new CustomEvent('ui-change', {
        bubbles: true,
        detail: { qty: el.dataset.state === 'removed' ? 0 : n, price },
      }),
    );
  };
  /* the shared stepper has already changed the number when this runs */
  on(el, 'click', (e) => {
    if (e.target.closest('.ui-cart-item__remove')) {
      el.dataset.state = 'removed';
      sync();
      $('.ui-cart-item__undo button', el).focus();
    } else if (e.target.closest('.ui-cart-item__undo button')) {
      el.dataset.state = 'default';
      sync();
      $('.ui-cart-item__remove', el).focus();
    } else if (e.target.closest('.ui-cart-item__qty')) sync();
  });
  on(input, 'change', sync);
  on(input, 'keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') setTimeout(sync);
  });
}
