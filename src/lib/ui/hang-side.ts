/* hang-side.ts: a panel that hangs in its opener's box (a menu, a select's list, a colour picker's) opens over the box
   where it has no room under it. No DOM at import. */

/** What stays free between what hangs and the edge of what is seen, in px. */
export const EDGE = 8;

/** What is seen over and under `box`, in whatever scrolls or cuts around it. */
export function roomAround(box: HTMLElement) {
  let start = 0,
    end = window.innerHeight;
  for (let p = box.parentElement; p; p = p.parentElement)
    if (getComputedStyle(p).overflowY !== 'visible') {
      const { top, bottom } = p.getBoundingClientRect();
      start = Math.max(start, top);
      end = Math.min(end, bottom);
    }
  const at = box.getBoundingClientRect();
  return { over: at.top - start, under: end - at.bottom, end };
}

/** Once per opened panel (a .ui-float in its opener's box), when it is shown: over the box where it does not fit under it
    and does over it. A side the page gave it stays. Returns what ends it. */
export function hangWhereRoom(panel: HTMLElement): () => void {
  const box = panel.offsetParent as HTMLElement | null;
  if (!box || panel.dataset.side || getComputedStyle(panel).position !== 'absolute')
    return () => {};
  const { over, under } = roomAround(box);
  const high = panel.offsetTop - box.offsetHeight + panel.offsetHeight + EDGE;
  if (high > under && high <= over) panel.dataset.side = 'top';
  return () => {
    delete panel.dataset.side;
  };
}
