/* tabs.ts: [role=tablist] with [role=tab] buttons, then one [role=tabpanel] per tab, in order. Says ui-pick with the
   chosen tab as its detail. No DOM at import. */
import { $$, on, type El } from './dom';

export function wireTabs(el: El): void {
  const tabs = $$('[role=tab]', el),
    panels = $$('[role=tabpanel]', el);
  const pick = (t: El, focus?: boolean) => {
    tabs.forEach((x, i) => {
      const sel = x === t;
      x.setAttribute('aria-selected', String(sel));
      x.tabIndex = sel ? 0 : -1;
      if (panels[i]) panels[i].hidden = !sel;
    });
    if (focus) t.focus();
    el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: t }));
  };
  tabs.forEach((t) => on(t, 'click', () => pick(t)));
  on(el, 'keydown', (e) => {
    // a tab that is off is passed over
    const live = tabs.filter((t) => !t.disabled),
      i = live.indexOf(document.activeElement as El),
      k = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (i < 0 || !k) return;
    e.preventDefault();
    pick(live[(i + k + live.length) % live.length]!, true);
  });
}
