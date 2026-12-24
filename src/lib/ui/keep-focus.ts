/* keep-focus.ts: where the focus goes when a part closed by a key takes it along (a banner by its own cross), in one
   place for the registry and React. Without it the focus falls to the page, and a screen reader loses its place. */

const STOPS = 'a[href], button, input, select, textarea, summary, [contenteditable], [tabindex]';

/** Call it with the click that closes `part`, before the part goes, and call what it returns once it is gone. The focus
    then moves to the next stop of the Tab key after the part, or the last one before it, in the dialog the part stands
    in, if in one. It is left alone when the part did not have it, when somebody has moved it by then, and after a press
    of the pointer (a field on a phone would bring up its keyboard). */
export function keepFocus(part: HTMLElement, by: { detail: number }): () => void {
  if (by.detail || !part.contains(document.activeElement)) return () => {};
  const room = part.closest('dialog, [role=dialog], [role=alertdialog]') ?? document;
  const [before, after]: [HTMLElement[], HTMLElement[]] = [[], []];
  for (const stop of room.querySelectorAll<HTMLElement>(STOPS)) {
    if (stop.tabIndex < 0 || part.contains(stop)) continue;
    const follows = part.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING;
    (follows ? after : before).push(stop);
  }
  return () => {
    const now = document.activeElement;
    if (now && now !== document.body && !part.contains(now)) return;
    for (const stop of [...after, ...before.reverse()]) {
      stop.focus(); // one that is hidden, disabled or gone does not take it
      if (document.activeElement === stop) return letGo();
    }
  };
}

/** Enter may still be held from the press that closed the part: it does not press what has the focus now. */
function letGo() {
  const held = (e: KeyboardEvent) => {
    if (e.repeat && e.key === 'Enter') e.preventDefault();
  };
  document.addEventListener('keydown', held, true);
  document.addEventListener('keyup', () => document.removeEventListener('keydown', held, true), {
    capture: true,
    once: true,
  });
}
