import type { ButtonHTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 버튼 (Button): does a thing. One primary button per screen. Registry: `button` in src/lib/ui/topics/basics.ts. */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'm' | 's';
  /** Where the icon sits; the icon itself is `iconContent`. */
  icon?: 'none' | 'start' | 'only';
  /** A shown state, for pictures; on a live screen hover, press and focus come from CSS. */
  state?: 'default' | 'hover' | 'pressed' | 'focus' | 'disabled';
  iconContent?: ReactNode;
  /** The label. With `icon="only"` it is not shown; give `aria-label` instead. */
  children?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'm',
  icon = 'none',
  state = 'default',
  iconContent,
  children,
  className,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('ui-button', className)}
      {...dataProps({ variant, size, icon, state })}
      disabled={disabled || state === 'disabled'}
      {...rest}
    >
      {icon !== 'none' && iconContent}
      {icon !== 'only' && children}
    </button>
  );
}
