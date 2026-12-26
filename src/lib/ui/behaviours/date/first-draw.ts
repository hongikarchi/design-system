/* first-draw.ts: a calendar draws itself once when it is wired, from what its element carries. A page may be in use
   before its script comes: the button that has the focus by then has it afterwards too */
import { $$, type El } from '../../dom';

export function firstDraw(el: El, draw: () => void): void {
  const at = $$('button', el).indexOf(document.activeElement as El);
  draw();
  $$('button', el)[at]?.focus({ preventScroll: true });
}
