/* utility-nav.ts: a press on [data-login] or [data-logout] says ui-sign with 'in' or 'out' as its detail: the page signs
   the person in or out. The root holds data-signed */
import { $, focused, on, type El } from '../../dom';

/** Returns what shows the links of a person signed in or out: the page calls it once that is so, after its
    sign-in dialog has closed and given the focus back. A sign-in that is broken off needs no call: nothing has changed. */
export function wireUtilityNav(el: El): (signed: 'in' | 'out') => void {
  on(el, 'click', (e) => {
    const link: El | null = e.target.closest('[data-login], [data-logout]');
    if (!link) return;
    const detail = link.matches('[data-login]') ? 'in' : 'out';
    el.dispatchEvent(new CustomEvent('ui-sign', { bubbles: true, detail }));
  });
  return (signed) => {
    const here = el.contains(focused(el));
    $('[data-when="out"]', el).hidden = signed === 'in';
    $('[data-when="in"]', el).hidden = signed === 'out';
    el.dataset.signed = signed;
    if (here) $(signed === 'in' ? '[data-logout]' : '[data-login]', el).focus();
  };
}
