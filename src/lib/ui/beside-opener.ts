/* beside-opener.ts: a panel in the top layer (a menu, a date list, a popover) stands beside the control that opened it.
   Nothing ties the two there, and a phone's keyboard moves the sheet the control is in (above-keyboard.ts): while the
   panel is open it is placed again whenever the keyboard has moved its opener. A panel that is not in the top layer
   (UI.float, Select, ColorPicker) hangs in its opener's box and needs none of this. No DOM at import. */
import { keyboardUp, windowHeight } from './above-keyboard';

export interface Beside {
  /** Places the panel again, as when its content has changed size. */
  place(): void;
  /** Whether a scroll now told is the keyboard's doing: the panel is beside its opener, so it stays open. Always false
      where no keyboard has been up. */
  stays(): boolean;
  end(): void;
}

/** Once per opened panel, when it is shown: under its opener, or over it where there is no room, lined up with its start
    edge, or its end edge with data-align="end". `side`: the side it keeps where neither has the room. */
export function besideOpener(
  opener: HTMLElement,
  panel: HTMLElement,
  { gap = 4, side }: { gap?: number; side?: 'bottom' | 'top' } = {},
): Beside {
  const view = window.visualViewport;
  let keyboard = keyboardUp(); // or has been, since the panel opened
  let at: DOMRect; // the opener, when the panel was placed
  const place = () => {
    const b = (at = opener.getBoundingClientRect()),
      r = panel.getBoundingClientRect();
    const below = b.bottom + gap,
      above = b.top - gap - r.height;
    const fitsBelow = below + r.height <= (keyboard ? windowHeight() : innerHeight) - 8,
      fitsAbove = above >= 8;
    const onTop =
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
  const still = () => {
    const now = opener.getBoundingClientRect();
    return (['top', 'right', 'bottom', 'left'] as const).every((edge) => now[edge] === at[edge]);
  };
  const look = () => {
    keyboard ||= keyboardUp();
    // an opener that stands still leaves the panel as it is: a field in it is typed in
    if (keyboard && !still()) place();
  };
  let frame = 0;
  // at once, before the scroll of a sheet that shrank or grew is told, and after all else that hears of the keyboard
  const moved = () => {
    if (!panel.isConnected) return end();
    look();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(look);
  };
  const end = () => {
    cancelAnimationFrame(frame);
    view?.removeEventListener('resize', moved);
    view?.removeEventListener('scroll', moved);
    document.removeEventListener('focusin', moved);
  };
  view?.addEventListener('resize', moved);
  view?.addEventListener('scroll', moved);
  // the sheet comes up also when the focus goes back to a field of it, and the viewport tells nothing of that
  document.addEventListener('focusin', moved);
  place();
  return { place, stays: () => keyboard && still(), end };
}
