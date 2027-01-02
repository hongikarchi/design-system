/* beside-opener.ts: a panel in the top layer (a menu, a date list, a popover) stands beside the control that opened it.
   Nothing ties the two there, and a phone's keyboard covers what is under it and moves the sheet the control is in: when
   above-keyboard.ts tells so, an open panel is placed again, inside what is still seen. For nothing else: a person's
   scroll parts the two or closes the panel, and a press or the focus leaves it where it is. A panel that is not in the
   top layer (UI.float, Select, ColorPicker) hangs in its opener's box and needs none of this. No DOM at import. */
import {
  MOVED,
  fixedTop,
  keyboardUp,
  onKeyboard,
  overKeyboard,
  show,
  windowHeight,
} from './above-keyboard';
import { focused } from './dom';
import { EDGE } from './hang-side';

/** So much of a panel is seen at least, in px, over its opener where neither side of that has it. */
const LEAST = 96;

export interface Beside {
  /** Places the panel again, as when its content has changed size. */
  place(): void;
  /** Whether a scroll or a resize now told is the keyboard's doing: the panel is beside its opener, so it stays open. A
      scroll is so only where a keyboard is up, or was when the panel opened, or has moved it: as one goes, its sheet
      grows and an iPhone's page moves back, and the scroll of that is told late. A resize is so where the window is as
      large as it was: Chrome on Android tells one for its keyboard. */
  stays(e: Event): boolean;
  end(): void;
}

/** Once per opened panel, when it is shown: under its opener, or over it where there is no room, lined up with its start
    edge, or its end edge with data-align="end". `side`: the side it keeps where neither has the room. There it moves up
    over its opener, so that all of it is in the window; higher than the window, it scrolls. */
export function besideOpener(
  opener: HTMLElement,
  panel: HTMLElement,
  { gap = 4, side }: { gap?: number; side?: 'bottom' | 'top' } = {},
): Beside {
  const size = () => `${innerWidth} ${windowHeight()}`;
  let placed = size(); // the window, when the panel was placed
  /** The opener, as what is fixed counts. */
  const where = () => {
    const { x, y, width, height } = opener.getBoundingClientRect();
    return new DOMRect(x, y - fixedTop(), width, height);
  };
  let at: DOMRect | undefined; // the opener, when the panel was placed
  let onTop = false;
  let followed = keyboardUp();
  const still = () => {
    const now = where();
    return (['top', 'right', 'bottom', 'left'] as const).every((edge) => now[edge] === at?.[edge]);
  };
  const { maxHeight, overflowY } = panel.style;
  /** The opener is out of what the keyboard leaves: the browser moves that to the field typed in, or the keyboard is on
      its way out. Till then the panel keeps to its opener. */
  const hidden = (b: DOMRect) => {
    const seen = overKeyboard();
    return seen && (b.top >= seen.bottom ? 'below' : b.bottom <= seen.top ? 'above' : null);
  };
  let saw = ''; // what the keyboard left of the window then
  const sees = () => JSON.stringify(overKeyboard());
  const place = () => {
    placed = size();
    const b = where();
    const seen = hidden(b) ? null : overKeyboard(),
      typedIn = seen && still() && saw === sees(); // a line more under the field in it: the panel keeps its side
    saw = sees();
    const { scrollTop } = panel;
    Object.assign(panel.style, { maxHeight, overflowY }); // as high as it is by itself
    at = b;
    const r = panel.getBoundingClientRect();
    const below = b.bottom + gap;
    let high = r.height;
    const from = (seen?.top ?? 0) + EDGE,
      to = (seen?.bottom ?? (keyboardUp() ? windowHeight() : innerHeight)) - EDGE;
    const [over, under] = [b.top - gap - from, to - below];
    const [fitsAbove, fitsBelow] = [high <= over, high <= under];
    if (seen && !typedIn) {
      // its own side where both have the room, and the one with more where neither has
      onTop = fitsAbove !== fitsBelow ? fitsAbove : fitsAbove ? side === 'top' : over > under;
    } else if (!seen) {
      // over an opener that the keyboard covers, where it is seen sooner
      const first = side === 'top' || hidden(b) === 'below';
      onTop = first ? fitsAbove || !fitsBelow : !fitsBelow && (fitsAbove || side !== 'bottom');
    }
    const neither = !keyboardUp() && !fitsAbove && !fitsBelow;
    if (seen) high = Math.min(high, Math.max(onTop ? over : under, LEAST), to - from);
    else if (neither) high = Math.min(high, to - from);
    const cut = high < r.height;
    const top = onTop ? b.top - gap - high : below;
    const left = panel.dataset.align === 'end' ? b.right - r.width : b.left;
    Object.assign(panel.style, {
      position: 'fixed',
      inset: 'auto',
      margin: '0',
      top: `${seen || neither ? Math.max(from, Math.min(top, to - high)) : onTop || side ? Math.max(EDGE, top) : top}px`,
      left: `${Math.max(EDGE, Math.min(left, innerWidth - r.width - EDGE))}px`,
      ...(cut && { maxHeight: `${high}px`, overflowY: 'auto' }),
    });
    if (!cut) return;
    panel.scrollTop = scrollTop;
    const field = focused(panel);
    if (field && field !== panel) show(field, panel);
  };
  let frame = 0;
  let pressed = false,
    late = false; // the keyboard moved the opener under a press, and the panel has not gone along yet
  const look = () => {
    const now = where(),
      { top, bottom } = now;
    // an opener that is gone or scrolled out of the window leaves the panel where it is, in the window
    if (bottom <= 0 || top >= windowHeight() || (still() && (hidden(now) || saw === sees())))
      return;
    if (pressed) late = true;
    else place();
  };
  const lookNext = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(look);
  };
  // at once, before the scroll of a sheet that shrank or grew is told, and after all else that hears of the keyboard
  const moved = () => {
    if (!panel.isConnected) return end();
    followed = true;
    look();
    lookNext();
  };
  // never from under a finger: the press would end on something else, and choose nothing. Its click ends it; one that
  // has none (a disabled button, a finger lifted outside) ends as long after as a phone may wait for a second tap
  let lifted: ReturnType<typeof setTimeout> | undefined;
  const press = () => {
    clearTimeout(lifted);
    pressed = true;
  };
  const release = () => {
    clearTimeout(lifted);
    pressed = false;
    if (late) look(); // at once: a scroll told before the next frame would close it
    late = false;
  };
  const lift = () => {
    if (pressed) lifted = setTimeout(release, 350);
  };
  const open = new AbortController();
  const { signal } = open;
  const end = () => {
    endKeyboard();
    Object.assign(panel.style, { maxHeight, overflowY });
    cancelAnimationFrame(frame);
    clearTimeout(lifted);
    open.abort();
  };
  document.addEventListener(MOVED, moved, { signal });
  const endKeyboard = onKeyboard(moved); // a layer that moves for it has done so: it listens since before
  panel.addEventListener('pointerdown', press, { signal });
  panel.addEventListener('click', release, { signal });
  document.addEventListener('pointerup', lift, { signal, capture: true });
  document.addEventListener('pointercancel', lift, { signal, capture: true });
  place();
  return {
    place,
    stays: (e) =>
      e.type === 'resize'
        ? size() === placed
        : (followed || keyboardUp() || !!window.visualViewport?.offsetTop) && (late || still()),
    end,
  };
}
