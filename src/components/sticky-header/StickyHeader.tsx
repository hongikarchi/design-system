import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/navigation.css';
import { whenScrolled } from '../../lib/ui/behaviours/navigation/sticky-header';
import { cx, dataProps } from '../../lib/ui/react';

/** 스티키 헤더 (Sticky header): the title and tools that stay at the top of a pane, or of the page, while it scrolls;
    once that has moved under it, a hairline. Registry: `sticky-header` in src/lib/ui/topics/navigation.ts. */
export interface StickyHeaderProps extends HTMLAttributes<HTMLElement> {
  /** Whether something has moved under it. Given, it is fixed (a picture); left out, the header follows the scroll of
      the nearest pane that scrolls, or of the page. */
  scrolled?: 'false' | 'true';
  /** `large`: the title at the headline size, where it is the name of the screen. The row is as high as before. */
  scale?: 'default' | 'large';
  /** The tools at the end of the row (a search or a menu button). */
  action?: ReactNode;
  /** The title. */
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function StickyHeader({
  scrolled,
  scale = 'default',
  action,
  children,
  className,
  ref,
  ...rest
}: StickyHeaderProps) {
  const own = useRef<HTMLElement | null>(null);
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (scrolled !== undefined) return;
    setMoved(false);
    return whenScrolled(own.current!, setMoved);
  }, [scrolled]);
  return (
    <header
      ref={(el) => {
        own.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      className={cx('ui-sticky-header', className)}
      {...dataProps({
        scrolled: scrolled ?? String(moved),
        scale: scale === 'large' ? 'large' : undefined,
      })}
      {...rest}
    >
      <b className="ui-sticky-header__title">{children}</b>
      {action}
    </header>
  );
}
