/* select.ts: the select drawn by the system (.ui-select): its button, the [role=listbox] .ui-float it opens, and the
   chosen value in .ui-select__value; with data-many="true" several are chosen. Says ui-pick with the chosen row as its
   detail. Its look is in topics/form.css. No DOM at import. */
import { $, $$, on, type El } from './dom';
import { float, rove } from './float';
import { uncutList } from './uncut-list';

export function wireSelect(el: El): void {
  const btn = $('.ui-select__button', el),
    list = $('[role=listbox]', el),
    val = $('.ui-select__value', el);
  if (list.hasAttribute('data-static')) return;
  const opts = () => $$('[role=option]', list);
  let inPlace: () => void;
  const f = float(btn, list, {
    onOpen: () => {
      inPlace = uncutList(btn, list);
      (opts().find((o) => o.getAttribute('aria-selected') === 'true') || opts()[0]!).focus();
    },
    onClose: () => inPlace(),
  });
  const pick = (o: El) => {
    if (el.dataset.many === 'true') {
      o.setAttribute('aria-selected', String(o.getAttribute('aria-selected') !== 'true'));
      const on = opts().filter((x) => x.getAttribute('aria-selected') === 'true');
      val.textContent = on.map((x) => x.dataset.label).join(', ') || '고르기';
      val.dataset.empty = String(!on.length);
      return;
    }
    opts().forEach((x) => x.setAttribute('aria-selected', String(x === o)));
    val.textContent = o.textContent;
    f.close(true);
    el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: o }));
  };
  on(btn, 'click', f.toggle);
  on(btn, 'keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      f.open();
    }
  });
  on(list, 'click', (e) => {
    const o = e.target.closest('[role=option]');
    if (o) pick(o);
  });
  on(list, 'keydown', (e) => {
    rove(list, '[role=option]', e);
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const o = document.activeElement!.closest('[role=option]') as El | null;
      if (o) pick(o);
    }
    if (e.key === 'Tab') f.close(false);
  });
}
