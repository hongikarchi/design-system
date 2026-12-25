/* float.ts: what opens beside its button (a menu, a list, a popover): open and close, and the keys inside. Its look is
   .ui-float. No DOM at import. */
import { $$, on, type El } from './dom';

export interface FloatApi {
  readonly isOpen: boolean;
  open(): void;
  close(refocus?: boolean): void;
  toggle(): void;
}

/** Opens the panel (a .ui-float, `hidden` at first) under its trigger; a press outside and Escape close it. */
export function float(
  trigger: HTMLElement,
  panel: HTMLElement,
  opt: { onOpen?: () => void; onClose?: () => void } = {},
): FloatApi {
  const outside = (e: any) => {
    if (!panel.contains(e.target) && !trigger.contains(e.target)) api.close(false);
  };
  const api: FloatApi = {
    get isOpen() {
      return !panel.hidden;
    },
    open() {
      if (!panel.hidden) return;
      panel.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', outside, true);
      if (opt.onOpen) opt.onOpen();
    },
    close(refocus?: boolean) {
      if (panel.hidden) return;
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      if (opt.onClose) opt.onClose();
      if (refocus) trigger.focus();
    },
    toggle() {
      panel.hidden ? api.open() : api.close(false);
    },
  };
  const esc = (e: any) => {
    if (e.key === 'Escape' && !panel.hidden) {
      e.stopPropagation();
      api.close(true);
    }
  };
  on(panel, 'keydown', esc);
  on(trigger, 'keydown', esc);
  return api;
}

/** The arrow keys, Home and End move the focus among the panel's matches. */
export function rove(panel: ParentNode, selector: string, e: KeyboardEvent): void {
  const list = $$(selector, panel).filter(
    (i) => !i.hidden && i.getAttribute('aria-disabled') !== 'true' && !i.disabled,
  );
  if (!list.length) return;
  const i = list.indexOf(document.activeElement as El);
  const next = (
    {
      ArrowDown: list[(i + 1) % list.length],
      ArrowUp: list[(i - 1 + list.length) % list.length],
      Home: list[0],
      End: list[list.length - 1],
    } as Record<string, El | undefined>
  )[e.key];
  if (next) {
    e.preventDefault();
    next.focus();
  }
}
