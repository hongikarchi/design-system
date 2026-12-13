import { useEffect, useRef, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 팝오버 (Popover): a small panel beside what opened it, with things to press inside; the screen behind stays
    usable. Registry: `popover` in src/lib/ui/topics/feedback.ts. It sits in a `PopoverAnchor` after the button
    that opens it, under it or (`side="top"`) above it. Open is the caller's state: `open` shows it; Escape and a
    press outside the anchor call `onClose`. On open the focus moves to its first control, and Escape brings it
    back to the opener. */
export interface PopoverProps extends HTMLAttributes<HTMLDivElement> {
  side?: 'bottom' | 'top';
  open?: boolean;
  onClose?: () => void;
  /** The panel's content: a title (`ui-popover__title`) and the controls. */
  children?: ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea';

export function Popover({
  side = 'bottom',
  open = false,
  onClose,
  children,
  className,
  onKeyDown,
  ...rest
}: PopoverProps) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const panel = box.current;
    if (!open || !panel) return;
    const back = document.activeElement as HTMLElement | null;
    panel.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const anchor = panel.parentElement ?? panel;
    const outside = (e: PointerEvent) => {
      if (!anchor.contains(e.target as Node)) close.current?.();
    };
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      if (panel.contains(document.activeElement)) back?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (!e.defaultPrevented && e.key === 'Escape') {
      e.stopPropagation();
      onClose?.();
    }
  };
  return (
    <div
      ref={box}
      className={cx('ui-popover ui-float', className)}
      {...dataProps({ side })}
      role="dialog"
      onKeyDown={keys}
      {...rest}
    >
      {children}
    </div>
  );
}

/** The place a popover hangs from: the button that opens it (`aria-haspopup="dialog"`, `aria-expanded`), then the
    `Popover`. */
export function PopoverAnchor({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx('ui-popover-anchor', className)} {...rest} />;
}
