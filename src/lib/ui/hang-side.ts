/* hang-side.ts: a panel that hangs in its opener's box (a menu, a select's list, a colour picker's) opens over the box
   where it has no room under it, and towards the other side where it has none on its own. A phone's keyboard takes from
   that room, also when it comes later (issue #795). No DOM at import. */
import { fixedTop, onKeyboard, overKeyboard } from './above-keyboard';

/** What stays free between what hangs and the edge of what is seen, in px. */
export const EDGE = 8;

/** What is seen over and under `box`, and from `left` to `right`, in whatever scrolls or cuts around it. */
export function roomAround(box: HTMLElement) {
  const seen = overKeyboard();
  const top = seen ? fixedTop() : 0; // rects may count from the edge of what is seen
  let start = seen ? seen.top + top : 0,
    end = seen ? seen.bottom + top : window.innerHeight,
    left = 0,
    right = document.documentElement.clientWidth;
  for (let p = box.parentElement; p; p = p.parentElement)
    if (getComputedStyle(p).overflowY !== 'visible') {
      const { top, bottom, left: from } = p.getBoundingClientRect();
      start = Math.max(start, top);
      end = Math.min(end, bottom);
      left = Math.max(left, from + p.clientLeft);
      right = Math.min(right, from + p.clientLeft + p.clientWidth);
    }
  const at = box.getBoundingClientRect();
  return { over: at.top - start, under: end - at.bottom, end, left, right };
}

/** Where a panel `wide` px across starts beside `box`, between `left` and `right` of what is seen, and the widest it may
    be there: from the box's start, else up to its end. Where neither has the room, one whose rows wrap takes the side
    with more of it, and another stands as near its start as it is seen whole. `end`: the page lines it up with the box's
    end. A panel as wide as its box stays on it, however near the edge that is. */
export function placeAcross(
  box: HTMLElement,
  wide: number,
  { left, right }: { left: number; right: number },
  { end = false, wraps = false } = {},
): { from: number; most: number } {
  const at = box.getBoundingClientRect();
  const first = Math.min(left + EDGE, at.left),
    last = Math.max(right - EDGE, at.right);
  const after = last - at.left,
    before = at.right - first;
  const fits = (room: number) => wide <= room + 1; // a width is told in whole px
  const back = end || (!fits(after) && (fits(before) || (wraps && before > after)));
  const most = back ? before : after;
  if (!end && !wraps && !fits(most))
    return { from: Math.max(first, last - wide), most: last - first };
  return { from: back ? at.right - Math.min(wide, most) : at.left, most };
}

/** Once per opened panel (a .ui-float in its opener's box), when it is shown, and again as a keyboard comes or goes: over
    the box where it does not fit under it and does over it, and across where it is seen whole. `wraps`: its rows take a
    second line where there is no room for one. A side the page gave it (data-side, data-align) stays. Returns what ends
    it. */
export function hangWhereRoom(panel: HTMLElement, wraps = false): () => void {
  let undo = hang(panel, wraps);
  const end = onKeyboard(() => {
    if (!panel.isConnected) return end(); // a plain page's panel, taken away while open
    undo();
    undo = hang(panel, wraps);
  });
  return () => {
    end();
    undo();
  };
}

function hang(panel: HTMLElement, wraps: boolean): () => void {
  const box = panel.offsetParent as HTMLElement | null;
  if (!box || getComputedStyle(panel).position !== 'absolute') return () => {};
  const { side, align } = panel.dataset;
  const { left, maxWidth, right } = panel.style;
  const room = roomAround(box);
  const now = panel.getBoundingClientRect();
  const { from, most } = placeAcross(box, now.width, room, { end: align === 'end', wraps });
  if (wraps && now.width > most) panel.style.maxWidth = `${most}px`; // before its height is read
  if (!align && Math.abs(from - now.left) > 1)
    Object.assign(panel.style, {
      left: `${panel.offsetLeft + from - now.left}px`,
      right: 'auto',
    });
  const high = panel.offsetTop - box.offsetHeight + panel.offsetHeight + EDGE;
  if (!side && high > room.under && high <= room.over) panel.dataset.side = 'top';
  return () => {
    if (!side) delete panel.dataset.side;
    Object.assign(panel.style, { left, maxWidth, right });
  };
}
