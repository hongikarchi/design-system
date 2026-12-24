/* pinned-names.ts: a table whose pinned names take up to half its frame (`name-width=longest`), used with the keys, in
   one place for the registry and the React part. What takes the focus comes out from behind the names, its ring
   included. A browser does not do it: it scrolls only to what is wholly out of the frame, and what lies under the
   pinned column counts as in it. */

/** The room the focus ring takes beside a control, in px. */
const RING = 4;

/** Heard on the frame (`.ui-table-wrap`) when something in it takes the focus. */
export function clearNames(frame: HTMLElement, focused: Element): void {
  const table = frame.firstElementChild;
  if (!table?.matches("[data-pin='first'][data-name-width='longest']")) return;
  // a menu open from a cell stands in it but lies over the table, and closes when the frame scrolls
  const cell = focused.closest('th, td, [popover], dialog');
  if (!cell || !('cellIndex' in cell) || cell.cellIndex === 0) return;
  // a pressed button stays under the pointer; a text field counts as reached by keys however it was
  if (!focused.matches(':focus-visible')) return;
  const names = (cell.parentElement as HTMLTableRowElement).cells[0]!.getBoundingClientRect();
  const box = focused.getBoundingClientRect();
  const strip = parseFloat(getComputedStyle(frame).scrollPaddingRight) || 0;
  const start = box.left - RING - names.right;
  const end = box.right + strip - frame.getBoundingClientRect().right;
  if (start < 0) frame.scrollLeft += start;
  else if (end > 0) frame.scrollLeft += Math.min(start, end);
}
