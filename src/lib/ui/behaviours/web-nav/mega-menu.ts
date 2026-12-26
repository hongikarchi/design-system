/* mega-menu.ts: a press (or the pointer resting on it) opens the wide panel; Escape and outside close */
import { $, on, type El } from '../../dom';
import { float } from '../../float';

export function wireMegaMenu(el: El): void {
  const b = $('.ui-mega-menu__trigger', el),
    panel = $('.ui-mega-menu__panel', el);
  const f = float(b, panel, {
    onOpen: () => (el.dataset.state = 'open'),
    onClose: () => (el.dataset.state = 'closed'),
  });
  let t: number | undefined;
  on(b, 'click', f.toggle);
  on(el, 'pointerenter', (e) => {
    if (e.pointerType === 'mouse') {
      clearTimeout(t);
      t = window.setTimeout(f.open, 150);
    }
  });
  on(el, 'pointerleave', (e) => {
    if (e.pointerType === 'mouse') {
      clearTimeout(t);
      t = window.setTimeout(() => f.close(false), 250);
    }
  });
  on(panel, 'click', (e) => {
    if (e.target.closest('a')) f.close(true);
  });
}
