import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 아바타 (Avatar): a person as a small circle, with the first letter of their name or a person icon. Registry:
    `avatar` in src/lib/ui/topics/basics.ts. The letter alone does not name the person: beside a name it is a
    picture; alone, give it `aria-label` (and `role="img"`) with the full name. */
export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  /** `icon` draws a person icon in place of the letter. */
  type?: 'initial' | 'icon';
  size?: 'm' | 's' | 'l';
  /** `online` adds the dot of someone connected now. */
  status?: 'none' | 'online';
  /** The first letter of the name (김). */
  children?: ReactNode;
}

export function Avatar({
  type = 'initial',
  size = 'm',
  status = 'none',
  children,
  className,
  ...rest
}: AvatarProps) {
  return (
    <span className={cx('ui-avatar', className)} {...dataProps({ type, size, status })} {...rest}>
      {type === 'icon' ? uiIcon('user') : children}
    </span>
  );
}
