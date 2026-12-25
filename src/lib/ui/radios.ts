/* radios.ts: a [role=radiogroup] of [role=radio] buttons (segmented control, rating ...). Says ui-pick with the chosen
   one as its detail, and keeps its value in data-value. No DOM at import. */
import { $$, on, type El } from './dom';

export function wireRadios(el: El): void {
  const list = $$('[role=radio]', el);
  const pick = (t: El, focus?: boolean) => {
    list.forEach((x) => {
      const sel = x === t;
      x.setAttribute('aria-checked', String(sel));
      x.tabIndex = sel ? 0 : -1;
    });
    if (focus) t.focus();
    el.dataset.value = t.dataset.value || t.textContent!.trim();
    el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: t }));
  };
  list.forEach((t) => on(t, 'click', () => pick(t)));
  on(el, 'keydown', (e) => {
    const i = list.indexOf(document.activeElement as El),
      k = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[
        e.key
      ];
    if (i < 0 || !k) return;
    e.preventDefault();
    pick(list[(i + k + list.length) % list.length]!, true);
  });
}
