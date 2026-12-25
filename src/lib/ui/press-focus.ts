/* press-focus.ts: a panel that closes on Escape hears the key where the focus is. Safari gives a control no focus when it
   is pressed (#413), and in every browser a press on what is no control (text, the colour plane) takes the focus out of
   the panel, to the dialog around it (#455). Shared by the popover and the colour picker, plain and React. */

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
