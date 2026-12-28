/* menu.ts: the menu under a button: a button with aria-haspopup and a [role=menu] .ui-float beside it. Says ui-pick with
   the chosen item as its detail. No DOM at import. */
import { $, $$, on, type El } from './dom';
import { float, rove } from './float';
import { menuStart } from './menu-start';

export function wireMenu(el: El): void {
  const btn = $('[aria-haspopup]', el),
    panel = $('[role=menu]', el);
  let last = false; // opened by the Up arrow
  const f = float(btn, panel, { onOpen: () => menuStart(panel, last)?.focus() });
  on(btn, 'click', f.toggle);
  on(btn, 'keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      last = e.key === 'ArrowUp';
      f.open();
      last = false;
    }
  });
  on(panel, 'keydown', (e) => {
    rove(panel, '[role^=menuitem]', e);
    if (e.key === 'Tab') f.close(false);
  });
  on(panel, 'click', (e) => {
    const it = e.target.closest('[role^=menuitem]');
    if (!it || it.getAttribute('aria-disabled') === 'true') return;
    if (it.getAttribute('role') === 'menuitemradio')
      $$('[role=menuitemradio]', panel).forEach((x) =>
        x.setAttribute('aria-checked', String(x === it)),
      );
    f.close(true);
    el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: it }));
  });
}
