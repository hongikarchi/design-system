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
import type { KeyboardEventHandler } from 'react';
import { holdSecondPress } from './second-press';

/** What may take the focus in a dialog; also where the five look for what takes it first. */
export const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The control last pressed in a dialog that has the focus itself. */
const pressed = new WeakMap<Element, Element>();
/** The dialogs that are open, the last opened last. */
const open: HTMLElement[] = [];
/** Where the focus was last; asked only while it is nowhere. A range stays where its element was when that is taken out
    of the page. */
let place: Range;

const stand = (el: Node) => {
  place.setStart(el, 0);
  place.collapse(true);
};
const moved = (e: FocusEvent) => stand(e.target as Node);

/** What has the focus, in the page or in the shadow tree the dialog is in; null when it is nowhere. */
const holder = (box: HTMLElement) => {
  const el = (box.getRootNode() as Document).activeElement ?? document.activeElement;
  return el === document.body ? null : el;
};

const shown = (el: Element) =>
  el.checkVisibility
    ? el.checkVisibility({ visibilityProperty: true })
    : el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible'; // Safari before 17.4

/** What Tab stops at in a dialog or a web component. What it passes over is no end: Tab would go on from there to the
    page. */
const stops = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>(`${FOCUSABLE}, summary`)].filter(
    (el) => el.tabIndex >= 0 && !el.matches(':disabled, [inert], [inert] *') && shown(el),
  );

/** A key that found the focus nowhere. */
const nowhere = (e: KeyboardEvent) => {
  if (e.target !== document.body || e.defaultPrevented) return;
  const box = open.filter(shown).at(-1);
  const was = place.startContainer as Element;
  const over = was.closest?.('dialog:modal'); // a shadow root has no closest
  if (!box || (over && !over.contains(box))) return; // the page's key, or the browser's for that <dialog>
  if (e.key === 'Tab') tabGoesRound(box, e);
  if (e.key !== 'Escape') return;
  // pressed again at its place: a popover there hears it before the dialog around it does, one closed by now does not,
  // and neither does the page
  e.stopImmediatePropagation();
  let at = box.contains(was) ? was : box;
  while (at !== box && !shown(at)) at = at.parentElement!;
  if (!at.dispatchEvent(new KeyboardEvent(e.type, e))) e.preventDefault();
};

/** Once per opened dialog, before the focus moves in. Returns what ends it. The press itself moves no focus: a row half
    out of view would scroll. */
export function keepsKeys(box: HTMLElement): () => void {
  holdSecondPress();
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
  // the place here too: the document does not hear of a move inside a shadow tree
  box.addEventListener(
    'focusin',
    (e) => {
      moved(e);
      if (e.target !== box) pressed.delete(box);
    },
    true,
  );
  place ??= new Range();
  const has = holder(box); // a field with autoFocus has it already
  stand(has && box.contains(has) ? has : box);
  open.push(box);
  // the same two for every dialog: added again, they are not heard twice. Both before the page's own listeners
  document.addEventListener('focusin', moved, true);
  window.addEventListener('keydown', nowhere, true);
  return () => {
    open.splice(open.indexOf(box), 1);
    if (open.length) return;
    document.removeEventListener('focusin', moved, true);
    window.removeEventListener('keydown', nowhere, true);
  };
}

/** The keys of a dialog: the page's own handler first, then Escape closes it and Tab stays in it. */
export const dialogKeys =
  (
    onKeyDown?: KeyboardEventHandler<HTMLDivElement>,
    onClose?: () => void,
  ): KeyboardEventHandler<HTMLDivElement> =>
  (e) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose?.();
    } else if (e.key === 'Tab') {
      tabGoesRound(e.currentTarget, e);
    }
  };

/** On a Tab in a dialog: from the last of its controls to the first and back; between them the browser moves on. */
export function tabGoesRound(box: HTMLElement, e: { shiftKey: boolean; preventDefault(): void }) {
  const has = holder(box);
  if (has && !box.contains(has)) return; // in a layer that is drawn elsewhere: React brings its keys here too
  // the stops further on inside the web component that has the focus, and in one within it
  const inner: HTMLElement[] = [];
  const side = e.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  for (let root = has?.shadowRoot; root; root = root.activeElement?.shadowRoot) {
    const at = root.activeElement;
    const further = (el: Element) => (at ? at.compareDocumentPosition(el) & side : !e.shiftKey);
    inner.push(...stops(root).filter(further));
    for (const el of root.querySelectorAll('*'))
      if (el.shadowRoot && further(el)) inner.push(...stops(el.shadowRoot));
  }
  const controls = stops(box);
  // a pressed control that is disabled or gone by now is none of them: from the dialog's start
  const last = has === box && controls.find((el) => el === pressed.get(box));
  if (last) last.focus({ preventScroll: true });
  else if (!has && !box.contains(place.startContainer)) box.focus({ preventScroll: true });
  const now = holder(box);
  if (now) stand(now);
  const on = e.shiftKey ? -1 : 1;
  if (!inner.length && !controls.some((el) => place.comparePoint(el, 0) === on)) {
    e.preventDefault();
    controls.at(e.shiftKey ? -1 : 0)?.focus();
    return;
  }
  // only while this key is handled: Safari's Shift+Tab stays on a pressed button that keeps a tabindex
  const passed = [...inner, ...controls].filter((el) => !el.hasAttribute('tabindex'));
  for (const el of passed) el.tabIndex = 0;
  setTimeout(() => {
    for (const el of passed)
      if (el.getAttribute('tabindex') === '0') el.removeAttribute('tabindex');
  });
  if (now !== box) return;
  // the focus away and back: Tab goes on from the dialog's start, not from the place last pressed
  const head = box.firstElementChild as HTMLElement;
  head.tabIndex = -1;
  head.focus({ preventScroll: true });
  box.focus({ preventScroll: true });
  head.removeAttribute('tabindex');
}
