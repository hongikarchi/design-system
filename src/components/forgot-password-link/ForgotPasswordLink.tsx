import type { AnchorHTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/login.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 비밀번호 찾기 (Forgot password link): sends a person who forgot the password to its reset (`href`). Registry:
    `forgot-password-link` in src/lib/ui/topics/login.ts. */
export interface ForgotPasswordLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** A shown state, for pictures; on a live screen hover and focus come from CSS. */
  state?: 'default' | 'hover' | 'focus';
  /** The words; 비밀번호를 잊으셨나요? when not given. */
  children?: ReactNode;
}

export function ForgotPasswordLink({
  state = 'default',
  children = '비밀번호를 잊으셨나요?',
  className,
  ...rest
}: ForgotPasswordLinkProps) {
  return (
    <a
      className={cx('ui-forgot-password-link ui-link', className)}
      {...dataProps({ state })}
      {...rest}
    >
      {children}
    </a>
  );
}
