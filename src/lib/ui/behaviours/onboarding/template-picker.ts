/* template-picker.ts: one card at a time, by press and by the arrow keys; 만들기 hands the picked one to the page */
import { $, $$, on, type El } from '../../dom';

export function wireTemplatePicker(
  el: El,
  {
    onCreate,
  }: {
    /** Called with the picked card's name after 만들기: the page makes the document. Left out, or with no card picked,
        nothing follows. */
    onCreate?: (name: string) => void;
  } = {},
): void {
  const cards = $$('[role=radio]', el);
  const pick = (c: El) =>
    cards.forEach((x) => {
      x.setAttribute('aria-checked', String(x === c));
      x.tabIndex = x === c ? 0 : -1;
    });
  on(el, 'click', (e) => {
    const c = e.target.closest('[role=radio]');
    if (c) pick(c);
    if (e.target.closest('.ui-template-picker > .ui-button')) {
      const cur = cards.find((x) => x.getAttribute('aria-checked') === 'true');
      if (cur) onCreate?.($('.ui-template-picker__name', cur).textContent!);
    }
  });
  on(el, 'keydown', (e) => {
    const i = cards.indexOf(document.activeElement as El),
      k = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[
        e.key
      ];
    if (i < 0 || !k) return;
    e.preventDefault();
    const n = cards[(i + k + cards.length) % cards.length]!;
    pick(n);
    n.focus();
  });
}
