/* dialog-tab.ts: Escape and Tab stay in an open dialog, for the React dialogs drawn in place (Modal, AlertDialog,
   BottomSheet, PhotoViewer, BiometricPrompt). A <dialog> opened with showModal() needs none of it: the page behind it
   is inert, and the browser closes it.
   A control that turns disabled, is hidden or goes away takes the focus with it, a frame later or without any event
   (Safari, when it is taken out), and the next key goes to the body. Nothing moves the focus then, so a reader and a
   phone's keyboard see no change: the next Escape or Tab is taken as pressed at the place where it was, and the
   browser's Tab goes on from there by itself.
   Safari has three ways of its own here: its Tab passes over buttons and links, a button pressed with the mouse takes
   no focus (the dialog around it does), and with the dialog focused Tab goes on from the place last pressed, which may
   be its end. In the other browsers none of this moves the focus elsewhere than it would go. No DOM at import. */

/** What may take the focus in a dialog; also where the five look for what takes it first. */
export const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The control last pressed in a dialog that has the focus itself. */
const pressed = new WeakMap<Element, Element>();
/** The dialogs that are open, the last opened last. */
const open: HTMLElement[] = [];
/** Where the focus is, or was last. A range stays where its element was when that is taken out of the page. */
let place: Range;

const stand = (el: Node) => {
  place.setStart(el, 0);
  place.collapse(true);
};
const moved = (e: FocusEvent) => stand(e.target as Node);

/** A key that found the focus nowhere. */
const nowhere = (e: KeyboardEvent) => {
  if (e.target !== document.body || e.defaultPrevented) return;
  const [box, was] = [open.at(-1)!, place.startContainer as Element];
  const over = was.closest('dialog:modal');
  if (over && !over.contains(box)) return; // the browser keeps the keys of that one
  if (e.key === 'Tab') tabGoesRound(box, e);
  if (e.key !== 'Escape') return;
  // pressed again at its place: a popover there hears it before the dialog around it does, one closed by now does not,
  // and neither does the page
  e.stopImmediatePropagation();
  let at = box.contains(was) ? was : box;
  while (at !== box && !at.checkVisibility()) at = at.parentElement!;
  at.dispatchEvent(new KeyboardEvent(e.type, e));
};

/** Once per opened dialog, before the focus moves in. Returns what ends it. The press itself moves no focus: a row half
    out of view would scroll. */
export function keepsKeys(box: HTMLElement): () => void {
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
  place ??= new Range();
  stand(box);
  open.push(box);
  // the same two for every dialog: added again, they are not heard twice
  document.addEventListener('focusin', moved);
  document.addEventListener('keydown', nowhere, true);
  return () => {
    open.splice(open.indexOf(box), 1);
    if (open.length) return;
    document.removeEventListener('focusin', moved);
    document.removeEventListener('keydown', nowhere, true);
  };
}

/** On a Tab in a dialog: from the last of its controls to the first and back; between them the browser moves on. */
export function tabGoesRound(box: HTMLElement, e: { shiftKey: boolean; preventDefault(): void }) {
  // what Tab does not stop at is no end: it would go on from there to the page
  const controls = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(':disabled, [inert], [inert] *') &&
      el.checkVisibility({ visibilityProperty: true }),
  );
  // a pressed control that is disabled or gone by now is none of them: from the dialog's start
  const last = document.activeElement === box && controls.find((el) => el === pressed.get(box));
  if (last) last.focus({ preventScroll: true });
  else if (!box.contains(place.startContainer)) box.focus({ preventScroll: true });
  const on = e.shiftKey ? -1 : 1;
  if (!controls.some((el) => place.comparePoint(el, 0) === on)) {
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
