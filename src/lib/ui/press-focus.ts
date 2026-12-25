/* press-focus.ts: Safari gives a control no focus when it is pressed, and a panel that closes on Escape hears the key
   where the focus is (#413). Shared by the popover and the colour picker, plain and React. In other browsers the
   control has the focus already. */

/** On a click in a panel: the focus goes to the pressed control, unless it is in the panel or was moved elsewhere. */
export function pressFocus(e: { currentTarget: EventTarget | null; target: EventTarget | null }) {
  if (!document.activeElement?.contains(e.currentTarget as Node)) return;
  const control = (e.target as Element).closest<HTMLElement>('a[href], button, input');
  control?.focus({ preventScroll: true });
}
