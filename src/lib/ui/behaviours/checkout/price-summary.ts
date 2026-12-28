/* price-summary.ts: el.dispatchEvent(new CustomEvent('ui-price', { detail: { goods, discount } })) writes the four rows
   anew: goods is the sum of the goods, discount says whether a coupon is on. A row the page does not have
   is passed over */
import { $, on, type El } from '../../dom';
import { won } from './won';

/** What is to be paid: the goods, the shipping, what a coupon takes off, and all of it together. */
export interface Bill {
  goods: number;
  ship: number;
  off: number;
  total: number;
}

/** Plays the short motion of a number that changed. */
export const bump = (el: El) => {
  el.removeAttribute('data-bump');
  void el.offsetWidth;
  el.setAttribute('data-bump', '');
};

export function wirePriceSummary(
  el: El,
  {
    bill = (goods) => ({ goods, ship: 0, off: 0, total: goods }),
  }: {
    /** The shop's own rule for shipping and coupons. Left out, shipping is free and a coupon takes nothing off. */
    bill?: (goods: number, discount: boolean) => Bill;
  } = {},
): void {
  const cell = (row: string): El | null => $(`[data-row="${row}"] dd`, el);
  const write = (row: string, text: string) => {
    const dd = cell(row);
    if (dd) dd.textContent = text;
  };
  on(el, 'ui-price', (e) => {
    const b = bill(+e.detail.goods || 0, !!e.detail.discount);
    el.dataset.discount = String(!!e.detail.discount);
    el.dataset.shipping = b.ship ? 'paid' : 'free';
    write('goods', won(b.goods));
    write('shipping', b.ship ? won(b.ship) : '무료');
    write('discount', '-' + won(b.off));
    const total = cell('total');
    if (total && total.textContent !== won(b.total)) {
      total.textContent = won(b.total);
      bump(total);
    }
  });
}
