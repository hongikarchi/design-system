import { useLayoutEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import { cx, dataProps } from '../../lib/ui/react';
import { keepTip } from '../../lib/ui/tip-place';

/** 툴팁 (Tooltip): says what an icon means, shown on hover or focus. Registry: `tooltip` in
    src/lib/ui/topics/feedback.ts. It sits in a `TooltipAnchor` beside what it explains, which shows it on hover
    and on focus inside (feedback.css); give the explained control `aria-describedby` with the tooltip's `id`. While it
    shows it is in the browser's top layer, so a frame that clips around it (a list's row) does not cut it. */
export interface TooltipProps extends HTMLAttributes<HTMLSpanElement> {
  side?: 'top' | 'bottom' | 'right' | 'left';
  /** Shown without hover, for pictures or a first hint. */
  show?: boolean;
  /** The words. */
  children?: ReactNode;
}

export function Tooltip({ side = 'top', show, children, className, ...rest }: TooltipProps) {
  const box = useRef<HTMLSpanElement>(null);
  /* The stylesheet alone shows and hides it, in its place; while it shows, this keeps it in the top layer, beside its
     anchor. An anchor that is covered (by a dialog) or has left its frame has it in its place, covered and cut as itself. */
  useLayoutEffect(() => {
    const tip = box.current;
    const anchor = tip?.parentElement;
    if (!anchor || !tip?.showPopover) return;
    let frame = 0;
    const lower = () => tip.removeAttribute('popover'); // the browser closes it with that
    const follow = () => {
      frame = 0;
      if (!show && !anchor.matches(':hover, :focus-within')) return lower();
      frame = requestAnimationFrame(follow);
      const b = anchor.getBoundingClientRect();
      const midX = b.left + b.width / 2;
      const midY = b.top + b.height / 2;
      if (!anchor.contains(document.elementFromPoint(midX, midY))) return lower();
      const x = side === 'left' ? b.left : side === 'right' ? b.right : midX;
      const y = side === 'top' ? b.top : side === 'bottom' ? b.bottom : midY;
      const zoom = tip.currentCSSZoom ?? 1;
      tip.style.setProperty('--_at', `${y / zoom}px auto auto ${x / zoom}px`);
      if (!tip.matches(':popover-open')) {
        tip.popover = 'manual';
        tip.showPopover();
      }
      keepTip(anchor);
    };
    const start = () => {
      frame ||= requestAnimationFrame(follow);
    };
    follow();
    anchor.addEventListener('pointerenter', start);
    anchor.addEventListener('focusin', start);
    return () => {
      cancelAnimationFrame(frame);
      lower();
      anchor.removeEventListener('pointerenter', start);
      anchor.removeEventListener('focusin', start);
    };
  }, [side, show]);
  return (
    <span
      ref={box}
      className={cx('ui-tooltip', className)}
      {...dataProps({ side, show: show ? 'true' : undefined })}
      role="tooltip"
      {...rest}
    >
      {children}
    </span>
  );
}

/** The place a tooltip hangs from: the control it explains, then the `Tooltip`. */
export function TooltipAnchor({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx('ui-tooltip-anchor', className)} {...rest} />;
}
