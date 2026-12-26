/* option-picker.ts: one of the [role=radio] buttons is picked; an unavailable one (aria-disabled) cannot be. Says
   ui-pick, or ui-unavailable, with the button as its detail. The root holds data-value from the first pick on */
import { $$, on, type El } from '../../dom';

export function wireOptionPicker(el: El): void {
  const said = (name: string, b: El) =>
    el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: b }));
  const list = () => $$('[role=radio]', el),
    ok = (b: El) => b.getAttribute('aria-disabled') !== 'true';
  const pick = (b: El, focus?: boolean) => {
    if (!ok(b)) return said('ui-unavailable', b);
    list().forEach((x) => {
      const s = x === b;
      x.setAttribute('aria-checked', String(s));
      x.tabIndex = s ? 0 : -1;
    });
    if (focus) b.focus();
    el.dataset.value = b.dataset.value;
    said('ui-pick', b);
  };
  on(el, 'click', (e) => {
    const b = e.target.closest('[role=radio]');
    if (b) pick(b);
  });
  on(el, 'keydown', (e) => {
    const k = (
        { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>
      )[e.key],
      able = list().filter(ok),
      i = able.indexOf(document.activeElement as El);
    if (!k || i < 0) return;
    e.preventDefault();
    pick(able[(i + k + able.length) % able.length]!, true);
  });
}
