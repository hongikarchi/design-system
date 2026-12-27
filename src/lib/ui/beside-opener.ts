/* beside-opener.ts: a panel in the top layer (a menu, a date list, a popover) stands beside the control that opened it.
   Nothing ties the two there, and a phone's keyboard moves the sheet the control is in: when above-keyboard.ts tells so,
   an open panel is placed again. For nothing else: a person's scroll parts the two or closes the panel, and a press or
   the focus leaves it where it is. A panel that is not in the top layer (UI.float, Select, ColorPicker) hangs in its
   opener's box and needs none of this. No DOM at import. */
import { MOVED, fixedTop, keyboardUp, windowHeight } from './above-keyboard';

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
    edge, or its end edge with data-align="end". `side`: the side it keeps where neither has the room. */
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
  const place = () => {
    placed = size();
    const up = keyboardUp(),
      typedIn = up && still(); // a line more under the field in it: the panel keeps its side
    const b = (at = where()),
      r = panel.getBoundingClientRect();
    const below = b.bottom + gap,
      above = b.top - gap - r.height;
    let fitsBelow = below + r.height <= (up ? windowHeight() : innerHeight) - 8,
      fitsAbove = above >= 8;
    if (up && fitsBelow && fitsAbove) {
      // the window goes on behind the keyboard, and over what is seen: the side where less of the panel is hidden
      const { offsetTop, height } = window.visualViewport!;
      const hiddenBelow = Math.max(below + r.height + 8 - offsetTop - height, 0),
        hiddenAbove = Math.max(offsetTop + 8 - above, 0);
      fitsBelow = hiddenBelow <= hiddenAbove;
      fitsAbove = hiddenAbove <= hiddenBelow;
    }
    if (!typedIn)
      onTop =
        side === 'top' ? fitsAbove || !fitsBelow : !fitsBelow && (fitsAbove || side !== 'bottom');
    const left = panel.dataset.align === 'end' ? b.right - r.width : b.left;
    Object.assign(panel.style, {
      position: 'fixed',
      inset: 'auto',
      margin: '0',
      top: `${onTop || side ? Math.max(8, onTop ? above : below) : below}px`,
      left: `${Math.max(8, Math.min(left, innerWidth - r.width - 8))}px`,
    });
  };
  let frame = 0;
  let pressed = false,
    late = false; // the keyboard moved the opener under a press, and the panel has not gone along yet
  const look = () => {
    const { top, bottom } = where();
    // an opener that is gone or scrolled out of the window leaves the panel where it is, in the window
    if (bottom <= 0 || top >= windowHeight() || still()) return;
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
    cancelAnimationFrame(frame);
    clearTimeout(lifted);
    open.abort();
  };
  document.addEventListener(MOVED, moved, { signal });
  panel.addEventListener('pointerdown', press, { signal });
  panel.addEventListener('click', release, { signal });
  document.addEventListener('pointerup', lift, { signal, capture: true });
  document.addEventListener('pointercancel', lift, { signal, capture: true });
  place();
  return {
    place,
    stays: (e) =>
      e.type === 'resize' ? size() === placed : (followed || keyboardUp()) && (late || still()),
    end,
  };
}
