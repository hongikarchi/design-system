import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/login.css';
import { cx, dataProps } from '../../lib/ui/react';

/** Another account a person may sign in with. */
export interface SocialAccount {
  value: string;
  /** Its name, read as `<name> 계정으로 계속`. */
  name: string;
  /** What stands in its mark; the first letter of its name when not given. */
  mark?: ReactNode;
}

/** 소셜 로그인 (Social login): signs in with an account a person already has elsewhere, one button each. Registry:
    `social-login` in src/lib/ui/topics/login.ts. The root is the group of buttons; the marks take three shapes in
    turn. While one account answers (`connecting`) its button says so and the others stand by. */
export interface SocialLoginProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** `icons` shows the marks alone, side by side. */
  layout?: 'stacked' | 'icons';
  /** A shown state of every button, for pictures; on a live screen hover comes from CSS, and `connecting` says which
      account answers. `disabled` turns them all off. */
  state?: 'default' | 'hover' | 'connecting' | 'disabled';
  accounts: SocialAccount[];
  /** The `value` of the account that is being connected. */
  connecting?: string;
  /** Called with the `value` of the account whose button is pressed. */
  onConnect?: (value: string) => void;
}

export function SocialLogin({
  layout = 'stacked',
  state = 'default',
  accounts,
  connecting,
  onConnect,
  className,
  ...rest
}: SocialLoginProps) {
  return (
    <div
      className={cx('ui-social-login-group', className)}
      {...dataProps({ layout })}
      role="group"
      aria-label="다른 계정으로 계속"
      {...rest}
    >
      {accounts.map((a, i) => {
        const busy = state === 'connecting' || a.value === connecting;
        const words = `${a.name} 계정으로 계속`;
        return (
          <button
            key={a.value}
            type="button"
            className="ui-social-login ui-button"
            {...dataProps({ layout, state: busy ? 'connecting' : state, mark: 'abc'[i % 3] })}
            aria-label={layout === 'icons' ? words : undefined}
            aria-busy={busy || undefined}
            disabled={state === 'disabled' || (connecting !== undefined && !busy)}
            onClick={() => {
              if (!busy) onConnect?.(a.value);
            }}
          >
            <span className="ui-social-login__mark" aria-hidden="true">
              {a.mark ?? a.name.charAt(0)}
            </span>
            {layout === 'stacked' && (
              <span className="ui-social-login__label">{busy ? '연결하는 중' : words}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
