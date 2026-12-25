/* second-press.ts: a button pressed twice in haste. The first press closes the layer it is in (a sheet, a drawer, a
   dialog), and the second would land on what lies under it: a tab, a link, a field. For a moment that place takes no
   press, in the page and in a layer that is still on its way out. Every other place, and the same one a moment later,
   reacts at once. For the React dialogs (dialog-tab.ts) and the HTML ones (behaviours.ts). No DOM at import. */

/** The longest between two presses that are one double press, in ms. Android takes 300, a computer 500. */
const HASTE = 400;
/** The furthest apart they are, in px: half of what a finger needs (--size-hit-touch). */
const NEAR = 22;

/** The last press that counted, and the layer it was in. */
let last: { x: number; y: number; at: number; layer: Element | undefined } | undefined;
/** The press now heard is the second of two: told when it begins, for all that comes of it. */
let second = false;

const heard = (e: MouseEvent) => {
  if (!e.isTrusted) return; // a press by code
  const { type, clientX: x, clientY: y, timeStamp: at } = e;
  if (type === 'pointerdown') {
    second =
      !!last?.layer &&
      at - last.at < HASTE &&
      Math.hypot(x - last.x, y - last.y) < NEAR &&
      (last.layer.matches('.is-closing') || !last.layer.getClientRects().length);
    const layer = e
      .composedPath()
      .find((el) => (el as Element).matches?.('.ui-layer, [class*="__scrim"]'));
    if (!second) last = { x, y, at, layer: layer as Element | undefined };
  }
  if (second) {
    e.stopImmediatePropagation();
    if (!type.startsWith('pointer')) e.preventDefault(); // the focus, and a link's way
  } else if (type === 'pointerup' && last) last.at = at;
};
/* closed by a key: no press did it */
const forget = () => {
  last = undefined;
  second = false;
};

/** Once is enough for a page; again changes nothing. */
export function holdSecondPress() {
  for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick'])
    window.addEventListener(kind, heard as (e: Event) => void, true);
  window.addEventListener('keydown', forget, true);
}
