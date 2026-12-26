/* mobile-menu.ts: the menu button opens the full-screen menu and turns into a cross. The element to wire is the one
   around both: the button with aria-expanded, outside the menu, and the .ui-mobile-menu */
import { $, $$, on, type El } from '../../dom';
import { icon } from '../../icons';

export function wireMobileMenu(el: El): void {
  const b = $('button[aria-expanded]', el),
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
    $$('a', m).forEach((x) => x.toggleAttribute('aria-current', x === a));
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
