/* dialog-tab.ts: Tab inside an open dialog, for the React dialogs drawn in place (Modal, AlertDialog, BottomSheet,
   PhotoViewer, BiometricPrompt). A <dialog> opened with showModal() needs none of it: the page behind it is inert.
   Safari has three ways of its own here: its Tab passes over buttons and links, a button pressed with the mouse takes
   no focus (the dialog around it does), and with the dialog focused Tab goes on from the place last pressed, which may
   be its end. In the other browsers none of this moves the focus elsewhere than it would go. No DOM at import. */

/** The control last pressed in a dialog that has the focus itself. */
const pressed = new WeakMap<Element, Element>();

/** Once per opened dialog. The press itself moves no focus: a button that turns disabled or goes away would take the
    focus and Escape with it, and a row half out of view would scroll. */
export function remembersPress(box: HTMLElement) {
  let down: Event | undefined;
  box.addEventListener('mousedown', (e) => {
    down = e;
    pressed.delete(box);
  });
  // at the click: the press of a label comes as one on its control
  box.addEventListener('click', (e) => {
    const control = (e.target as Element).closest('a[href], button, input, select');
    if (!control || !e.isTrusted || down?.defaultPrevented) return;
    if (document.activeElement === box) pressed.set(box, control);
  });
  box.addEventListener('focusin', (e) => {
    if (e.target !== box) pressed.delete(box);
  });
}

/** On a Tab in a dialog: from the last of its controls to the first and back; between them the browser moves on. */
export function tabGoesRound(
  e: { currentTarget: HTMLElement; shiftKey: boolean; preventDefault(): void },
  controls: HTMLElement[],
) {
  const box = e.currentTarget;
  const now = document.activeElement;
  // a pressed control that is disabled or gone by now is none of them: from the dialog's start
  const last = now === box && controls.find((el) => el === pressed.get(box));
  if (last) last.focus({ preventScroll: true });
  const at = controls.indexOf(document.activeElement as HTMLElement);
  if (e.shiftKey ? at <= 0 : at === controls.length - 1) {
    e.preventDefault();
    controls.at(e.shiftKey ? -1 : 0)?.focus();
    return;
  }
  // only while this key is handled: Safari's Shift+Tab stays on a pressed button that keeps a tabindex
  const passed = controls.filter((el) => !el.hasAttribute('tabindex'));
  for (const el of passed) el.tabIndex = 0;
  setTimeout(() => {
    for (const el of passed)
      if (el.getAttribute('tabindex') === '0') el.removeAttribute('tabindex');
  });
  if (document.activeElement !== box) return;
  // the focus away and back: Tab goes on from the dialog's start, not from the place last pressed
  const head = box.firstElementChild as HTMLElement;
  head.tabIndex = -1;
  head.focus({ preventScroll: true });
  box.focus({ preventScroll: true });
  head.removeAttribute('tabindex');
}
