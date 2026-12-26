/* sticky-header.ts: marks itself (data-scrolled) once the pane it sticks to has been scrolled */
import { on, type El } from '../../dom';

export function wireStickyHeader(el: El): void {
  let box = el.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  if (box)
    on(box, 'scroll', () => {
      el.dataset.scrolled = String(box.scrollTop > 0);
    });
}
