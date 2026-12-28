/* mobile-menu.ts: the menu button opens the full-screen menu and turns into a cross. The element to wire is the one
   around both: the button and the .ui-mobile-menu */
import { $, $$, on, type El } from '../../dom';
import { icon } from '../../icons';

export function wireMobileMenu(
  el: El,
  {
    button,
  }: {
    /** The button that opens the menu, which gets its own icon and name. Left out, the first with aria-expanded and no
        aria-haspopup (a language button has that one). */
    button?: El | null;
  } = {},
): void {
  const b = button ?? $('button[aria-expanded]:not([aria-haspopup])', el),
    m = $('.ui-mobile-menu', el);
  const set = (open: boolean) => {
    m.hidden = !open;
    m.dataset.state = open ? 'open' : 'closed';
    b.setAttribute('aria-expanded', String(open));
    b.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    b.innerHTML = icon(open ? 'close' : 'menu');
    if (open) $('a', m).focus();
  };
  on(b, 'click', () => set(m.hidden as boolean));
  on(m, 'click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    $$('a', m).forEach((x) => x.removeAttribute('aria-current'));
    a.setAttribute('aria-current', 'page');
    set(false);
    b.focus();
  });
  on(el, 'keydown', (e) => {
    if (e.key === 'Escape' && !m.hidden) {
      set(false);
      b.focus();
    }
  });
}
