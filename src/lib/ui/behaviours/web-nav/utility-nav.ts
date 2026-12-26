/* utility-nav.ts: a press on [data-login] or [data-logout] swaps the account links. The root holds data-signed */
import { $, on, type El } from '../../dom';

export function wireUtilityNav(el: El): void {
  on(el, 'click', (e) => {
    const inn = e.target.closest('[data-login]'),
      out = e.target.closest('[data-logout]');
    if (!inn && !out) return;
    $('[data-when="out"]', el).hidden = !!inn;
    $('[data-when="in"]', el).hidden = !out ? false : true;
    el.dataset.signed = inn ? 'in' : 'out';
    $(inn ? '[data-logout]' : '[data-login]', el).focus();
  });
}
