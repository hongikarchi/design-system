import { useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

const signs = { info: 'info', success: 'check-circle', danger: 'alert' } as const;

/** 배너 (Banner): an important notice that stays until it is closed. Registry: `banner` in
    src/lib/ui/topics/feedback.ts. The sign follows `type`; the cross hides it (its own state) and calls
    `onDismiss`. With `hasAction="true"` the second line is the `action` button (`onAction`), otherwise `detail`. */
export interface BannerProps extends HTMLAttributes<HTMLDivElement> {
  type?: 'info' | 'success' | 'danger';
  hasAction?: 'true' | 'false';
  /** The notice, in bold. */
  children?: ReactNode;
  /** The second line, when there is no action. */
  detail?: ReactNode;
  /** The label of the action, when `hasAction="true"`. */
  action?: ReactNode;
  onAction?: () => void;
  onDismiss?: () => void;
}

export function Banner({
  type = 'info',
  hasAction = 'true',
  children,
  detail,
  action,
  onAction,
  onDismiss,
  className,
  ...rest
}: BannerProps) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <div
      className={cx('ui-banner', className)}
      {...dataProps({ type, 'has-action': hasAction })}
      role="status"
      {...rest}
    >
      {uiIcon(signs[type])}
      <p className="ui-banner__text">
        <b>{children}</b>
        {hasAction === 'true'
          ? action && (
              <button type="button" className="ui-banner__action" onClick={onAction}>
                {action}
              </button>
            )
          : detail && <span>{detail}</span>}
      </p>
      <button
        type="button"
        className="ui-banner__close"
        aria-label="닫기"
        onClick={() => {
          setHidden(true);
          onDismiss?.();
        }}
      >
        {uiIcon('close', 's')}
      </button>
    </div>
  );
}
