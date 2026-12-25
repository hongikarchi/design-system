/* press-focus.ts: a panel that closes on Escape hears the key where the focus is. Safari gives a control no focus when it
   is pressed (#413), and in every browser a press on what is no control (text, the colour plane) takes the focus out of
   the panel, to the dialog around it (#455). So a press in the panel takes the focus into it, and while the focus is
   elsewhere the panel hears Escape all the same (#467). Shared by what opens a panel, plain and React. */

/** On a click in a panel: the focus goes to the pressed control, or to the panel itself where none was pressed, unless it
    is in the panel or was moved elsewhere. */
export function pressFocus(e: { currentTarget: EventTarget | null; target: EventTarget | null }) {
  const panel = e.currentTarget as HTMLElement;
  if (!document.activeElement?.contains(panel)) return;
  const control = (e.target as Element).closest<HTMLElement>('a[href], button, input');
  if (!control) {
    panel.tabIndex = -1;
    panel.style.outline = 'none'; // opened with the keys, it would get a focus ring from a press
  }
  (control ?? panel).focus({ preventScroll: true });
}

/** Once per opened panel: Escape closes it first while the focus is outside it (on what opened it, in a field beside it,
    nowhere); inside it, its own handler hears the key. Taken on its way down: a dialog around the panel would close on
    it first. A layer that has the focus and does not hold the panel keeps its own Escape. Returns what ends it. */
export function escapeOutside(panel: HTMLElement, close: () => void): () => void {
  const escape = (e: KeyboardEvent) => {
    const at = e.target as Element;
    if (e.key !== 'Escape' || e.defaultPrevented || panel.contains(at)) return;
    const layer = at.closest?.('.ui-float, dialog, [role$="dialog"]');
    if (layer && !layer.contains(panel)) return;
    e.preventDefault(); // the browser would close a <dialog> around it too
    e.stopPropagation();
    close();
  };
  document.addEventListener('keydown', escape, true);
  return () => document.removeEventListener('keydown', escape, true);
}
