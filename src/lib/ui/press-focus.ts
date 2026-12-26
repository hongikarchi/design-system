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

/** The panels that are open. */
const open = new Set<HTMLElement>();
const seen = (el: HTMLElement) =>
  el.checkVisibility?.({ visibilityProperty: true }) ?? el.getClientRects().length > 0; // Safari before 17.4

/** Whether `el` holds the panel, also one in a shadow root in it. */
const holds = (el: Node, panel: Node): boolean => {
  const { host } = panel.getRootNode() as ShadowRoot;
  return el.contains(panel) || (!!host && holds(el, host));
};

/** Once per opened panel: Escape closes it first while the focus is outside it (on what opened it, in a field beside it,
    nowhere), the innermost first where one stands in another; inside it, its own handler hears the key. Taken on its way
    down: a dialog around the panel would close on it first. A layer that has the focus and does not hold the panel keeps
    its own Escape, and a panel that is not seen takes none. While a syllable is composed the key is the composition's:
    nothing closes. `close` is told whether the focus goes back to what opened the panel: not out of a field beside it.
    Returns what ends it; a panel that was hidden or taken out of the page without it ends by itself. */
export function escapeOutside(panel: HTMLElement, close: (back: boolean) => void): () => void {
  const end = () => {
    open.delete(panel);
    document.removeEventListener('keydown', escape, true);
  };
  const escape = (e: KeyboardEvent) => {
    if (panel.hidden || !panel.isConnected) return end();
    if (e.key !== 'Escape' || e.defaultPrevented || !seen(panel)) return;
    const path = e.composedPath() as Element[]; // in a shadow root the target is its host
    const layer = path.find((el) => el.matches?.('.ui-float, dialog, [role$="dialog"]'));
    if (layer && !holds(layer, panel)) return;
    const composing = e.isComposing || e.keyCode === 229; // Safari tells it by the code alone
    const inner = [...open].some((el) => el !== panel && holds(panel, el) && seen(el));
    if (!composing && (inner || path.includes(panel))) return;
    e.preventDefault(); // the browser would close a <dialog> around it too
    e.stopPropagation();
    if (!composing) close(document.activeElement === document.body || holds(path[0]!, panel));
  };
  open.add(panel);
  document.addEventListener('keydown', escape, true);
  return end;
}

/** Once per opened panel: a press outside `root` (the panel and what opened it) closes it, and so does Escape, as
    `escapeOutside` says. Returns what ends both. */
export function closesOutside(
  root: HTMLElement,
  panel: HTMLElement,
  close: (back: boolean) => void,
) {
  const outside = (e: PointerEvent) => {
    if (!e.composedPath().includes(root)) close(false); // in a shadow root the target is its host
  };
  document.addEventListener('pointerdown', outside, true);
  const endEscape = escapeOutside(panel, close);
  return () => {
    document.removeEventListener('pointerdown', outside, true);
    endEscape();
  };
}
