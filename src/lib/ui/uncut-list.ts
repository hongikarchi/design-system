/* uncut-list.ts: the open list of a select in a sheet, a drawer, a modal or a card. It hangs in its field's box, so what
   scrolls there cuts it (in a short sheet one row was left), and a card cuts what reaches over its round corners. One
   that is cut goes into the browser's top layer, at the same place and as wide, or over the field where there is more
   room, and is no higher than that room; it goes along with its field while a phone's keyboard, a scroll or the sheet's
   opening moves that. One that is seen whole stays in its box, and so does every list outside these. No DOM at import. */

import { fixedTop } from './above-keyboard';

/** What stays free between the list and the edge of what is seen, in px. */
const EDGE = 8;

/** Once per opened list, when it is shown and before the focus moves into it. Returns what ends it. */
export function uncutList(button: HTMLElement, list: HTMLElement): () => void {
  const whole = list.getBoundingClientRect();
  const lowest = document.elementFromPoint(whole.left + whole.width / 2, whole.bottom - 2);
  if (!list.showPopover || !list.closest('.ui-layer, .ui-card') || list.contains(lowest))
    return () => {};
  const box = list.offsetParent as HTMLElement;
  const high = list.offsetHeight;
  const gap = list.offsetTop - box.offsetHeight;
  const own = list.style.cssText;
  let frame = 0;
  const lower = () => {
    list.removeAttribute('popover'); // the browser closes it with that
    list.style.cssText = own;
  };
  const follow = () => {
    if (!list.isConnected) return; // a plain page's list, taken away while open
    frame = requestAnimationFrame(follow);
    const seenAt = box.getBoundingClientRect();
    const { left, width } = seenAt;
    // a field that is covered, or has left what scrolls, has its list cut as itself
    if (
      !button.contains(document.elementFromPoint(left + width / 2, seenAt.top + seenAt.height / 2))
    )
      return lower();
    if (!list.matches(':popover-open')) {
      list.popover = 'manual';
      list.showPopover();
    }
    const top = seenAt.top - fixedTop(), // as what is fixed counts
      bottom = top + seenAt.height;
    const view = window.visualViewport;
    const seen = view?.scale === 1 ? view : { offsetTop: 0, height: window.innerHeight };
    const above = top - gap - seen.offsetTop - EDGE;
    const below = seen.offsetTop + seen.height - EDGE - bottom - gap;
    const under = below >= Math.min(high, above);
    const height = Math.min(high, under ? below : above);
    Object.assign(list.style, {
      position: 'fixed',
      inset: `${under ? bottom + gap : top - gap - height}px auto auto ${left}px`,
      margin: '0',
      minWidth: `${width}px`,
      maxWidth: `${document.documentElement.clientWidth - left - EDGE}px`,
      maxHeight: `${height}px`,
    });
  };
  follow();
  return () => {
    cancelAnimationFrame(frame);
    lower();
  };
}
