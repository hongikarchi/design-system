/* dialog-tab.ts: Tab inside an open dialog, for the React dialogs drawn in place (Modal, AlertDialog, BottomSheet,
   PhotoViewer, BiometricPrompt). A <dialog> opened with showModal() needs none of it: the page behind it is inert.
   Safari has three ways of its own here: its Tab passes over buttons and links, a button pressed with the mouse takes
   no focus (the dialog around it does), and with the dialog focused Tab goes on from the place last pressed, which may
   be its end. In the other browsers none of this moves the focus elsewhere than it would go. No DOM at import. */

/** Once per opened dialog: a control pressed with the mouse has the focus, so Tab goes on from it. */
export function pressTakesFocus(box: HTMLElement) {
  let down: Event | undefined;
  box.addEventListener('mousedown', (e) => (down = e));
  // at the click, before React's handlers: the press of a label comes as one on its control
  box.addEventListener('click', (e) => {
    const pressed = (e.target as Element).closest<HTMLElement>('a[href], button, input, select');
    if (!e.isTrusted || down?.defaultPrevented || document.activeElement !== box) return;
    pressed?.focus();
  });
}

/** On a Tab in a dialog: from the last of its controls to the first and back; between them the browser moves on. */
export function tabGoesRound(
  e: { currentTarget: HTMLElement; shiftKey: boolean; preventDefault(): void },
  controls: HTMLElement[],
) {
  const box = e.currentTarget;
  const at = controls.indexOf(document.activeElement as HTMLElement);
  if (e.shiftKey ? at <= 0 : at === controls.length - 1) {
    e.preventDefault();
    controls.at(e.shiftKey ? -1 : 0)?.focus();
    return;
  }
  // only while this key is handled: Safari's Shift+Tab stays on a pressed button that keeps a tabindex
  const passed = controls.filter((el) => !el.hasAttribute('tabindex'));
  for (const el of passed) el.tabIndex = 0;
  setTimeout(() => passed.forEach((el) => el.removeAttribute('tabindex')));
  if (document.activeElement !== box) return;
  // the focus away and back: Tab goes on from the dialog's start, not from the place last pressed
  const head = box.firstElementChild as HTMLElement;
  head.tabIndex = -1;
  head.focus({ preventScroll: true });
  box.focus({ preventScroll: true });
  head.removeAttribute('tabindex');
}
