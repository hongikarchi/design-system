/* float.ts: what opens beside its button (a menu, a list, a popover): open and close, and the keys inside. Its look is
   .ui-float. No DOM at import. */
import { $$, focused, on, type El } from './dom';
import { escapeOutside } from './press-focus';
import { hangWhereRoom } from './hang-side';

export interface FloatApi {
  readonly isOpen: boolean;
  open(): void;
  close(refocus?: boolean): void;
  toggle(): void;
}

/** Opens the panel (a .ui-float, `hidden` at first) under its trigger, or over it where only there is room; a press outside and Escape close it. */
export function float(
  trigger: HTMLElement,
  panel: HTMLElement,
  opt: {
    onOpen?: () => void;
    onClose?: () => void;
    /** What places the panel once it is shown, in place of hangWhereRoom; returns what ends it. */
    hang?: (panel: HTMLElement) => () => void;
  } = {},
): FloatApi {
  let endEscape: (() => void) | undefined, endSide: (() => void) | undefined;
  const outside = (e: PointerEvent) => {
    const path = e.composedPath(); // in a shadow root the target is its host
    if (!path.includes(panel) && !path.includes(trigger)) api.close(false);
  };
  const api: FloatApi = {
    get isOpen() {
      return !panel.hidden;
    },
    open() {
      if (!panel.hidden) return;
      panel.hidden = false;
      endSide = opt.hang ? opt.hang(panel) : hangWhereRoom(panel);
      trigger.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', outside, true);
      endEscape?.(); // still there where a page hid the panel itself
      endEscape = escapeOutside(panel, (back) => api.close(back));
      if (opt.onOpen) opt.onOpen();
    },
    close(refocus?: boolean) {
      if (panel.hidden) return;
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      endEscape?.();
      endSide?.();
      if (opt.onClose) opt.onClose();
      if (refocus) trigger.focus();
    },
    toggle() {
      panel.hidden ? api.open() : api.close(false);
    },
  };
  on(panel, 'keydown', (e) => {
    if (panel.contains(e.target.closest('dialog'))) return; // a dialog in the panel closes before it
    if (e.key === 'Escape' && !panel.hidden) {
      e.preventDefault(); // the browser would close a <dialog> around it too
      e.stopPropagation();
      api.close(true);
    }
  });
  return api;
}

/** The arrow keys, Home and End move the focus among the panel's matches. */
export function rove(
  panel: ParentNode,
  selector: string,
  e: KeyboardEvent,
  /** The choices lie in a row: Left and Right move too. */
  row = false,
): void {
  const list = $$(selector, panel).filter(
    (i) => !i.hidden && i.getAttribute('aria-disabled') !== 'true' && !i.disabled,
  );
  if (!list.length) return;
  const i = list.indexOf(focused(panel)!);
  const on = list[(i + 1) % list.length];
  const back = list[(i - 1 + list.length) % list.length];
  const next = (
    {
      ArrowDown: on,
      ArrowUp: back,
      ...(row && !e.altKey && !e.ctrlKey && !e.metaKey && { ArrowRight: on, ArrowLeft: back }),
      Home: list[0],
      End: list[list.length - 1],
    } as Record<string, El | undefined>
  )[e.key];
  if (next) {
    e.preventDefault();
    next.focus();
  }
}
