/* keep-focus.ts: where the focus goes when a part closed by a key takes it along (a banner by its own cross), in one
   place for the registry and React. Without it the focus falls to the page, and a screen reader loses its place. */

const STOPS = 'a[href], button, input, select, textarea, summary, [contenteditable], [tabindex]';

/** Call it with the click that closes `part`, before the part goes, and call what it returns once it is gone. The focus
    then moves to the next control after the part, or the last one before it, in the dialog the part stands in, if in
    one. The page never scrolls for it: when that control is out of view, what follows the part has the focus instead,
    and the Tab key goes on from there. It is left alone when the part did not have it, when somebody has moved it by
    then, and after a press of the pointer (a field on a phone would bring up its keyboard). */
export function keepFocus(part: HTMLElement, by: { detail: number }): () => void {
  if (by.detail || !part.contains(document.activeElement)) return () => {};
  const room = part.closest<HTMLElement>('dialog, [role=dialog], [role=alertdialog]');
  const place = document.createRange(); // a live one: it stays where the part was
  place.setStartAfter(part);
  const follows = (el: Element) => place.comparePoint(el, 0) > 0;
  return () => {
    const now = document.activeElement;
    if (now && now !== document.body && !part.contains(now)) return;
    if (room && !room.isConnected) return;
    const stops = [...(room ?? document).querySelectorAll<HTMLElement>(STOPS)].filter(isStop);
    const before = stops.filter((el) => !follows(el)).reverse();
    for (const stop of [...stops.filter(follows), ...before]) {
      if (!inView(stop)) break;
      if (takes(stop)) return letGo();
    }
    const end = room?.parentElement ?? document.documentElement;
    let at = place.startContainer as HTMLElement | null;
    for (; at && at !== end; at = at.parentElement) {
      const next = [...at.children].find((el) => follows(el) && isShown(el));
      for (const el of [next, at] as HTMLElement[]) {
        if (!el || !isShown(el) || el === document.body) continue;
        if (el.tabIndex < 0) lendStop(el);
        else if (!inView(el)) continue;
        if (takes(el)) return letGo();
      }
    }
  };
}

/** Safari has checkVisibility from 17.4. */
const isShown = (el: Element) =>
  el.checkVisibility?.({ visibilityProperty: true }) ?? el.getClientRects().length > 0;

/** Whether the Tab key stops at it; of a group of radio buttons, only at the chosen one. */
function isStop(el: HTMLElement): boolean {
  if (el.tabIndex < 0 || el.matches(':disabled, [inert], [inert] *') || !isShown(el)) return false;
  if (!el.matches('[type=radio][name]:not(:checked)')) return true;
  const { form, name } = el as HTMLInputElement;
  return !(form ?? document).querySelector(`[type=radio][name="${CSS.escape(name)}"]:checked`);
}

/** Whether its middle can be seen: not scrolled away, in the window or in a box that scrolls. */
function inView(el: HTMLElement): boolean {
  const { x, y, width, height } = el.getBoundingClientRect();
  const there = document.elementFromPoint(x + width / 2, y + height / 2);
  return !!there && (el.contains(there) || !!there.closest('label')?.contains(el));
}

/** Lets what is no control take the focus, and have it back from a dialog, until the next press of the pointer: a press
    on its text would give it the focus again, and the keys that scroll would miss a box that scrolls inside it. */
function lendStop(el: HTMLElement) {
  if (el.hasAttribute('tabindex')) return;
  el.tabIndex = -1;
  const back = () => el.removeAttribute('tabindex');
  document.addEventListener('pointerdown', back, { capture: true, once: true });
}

/** No ring on what is no control (it is not in the order of the Tab key). */
function takes(el: HTMLElement): boolean {
  el.focus({
    preventScroll: true,
    ...(el.tabIndex < 0 && { focusVisible: false }),
  } as FocusOptions);
  return document.activeElement === el;
}

/** Enter may still be held from the press that closed the part: it does not press what has the focus now. */
function letGo() {
  const held = (e: KeyboardEvent) => {
    if (e.repeat) return e.preventDefault();
    document.removeEventListener('keydown', held, true);
    document.removeEventListener('keyup', held, true);
  };
  document.addEventListener('keydown', held, true);
  document.addEventListener('keyup', held, true);
}
