import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import { keepFocus } from '../../lib/ui/keep-focus';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

const signs = { info: 'info', success: 'check-circle', warn: 'alert', danger: 'x-circle' } as const;

/** 배너 (Banner): an important notice that stays until it is closed. Registry: `banner` in
    src/lib/ui/topics/feedback.ts. The sign follows `type`, as a tag's does; the cross hides it (its own state) and calls
    `onDismiss`. `ground` is quiet for news and success; tinted when the person must act or something failed and the
    screen would otherwise be read past, and never on several at once. With `hasAction="true"` the second line is the `action` button (`onAction`), otherwise `detail`.
    Closed by a key, it leaves the focus on what follows it (keep-focus.ts), unless `onDismiss` moves it elsewhere. */
export interface BannerProps extends HTMLAttributes<HTMLDivElement> {
  type?: 'info' | 'success' | 'warn' | 'danger';
  /** `tinted` lays the state's palest colour under the notice. */
  ground?: 'quiet' | 'tinted';
  hasAction?: 'true' | 'false';
  /** `false` has no cross: the notice goes only when what it asks is done, and the caller takes it away. Give it an
      action. */
  closable?: 'true' | 'false';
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
  ground = 'quiet',
  hasAction = 'true',
  closable = 'true',
  children,
  detail,
  action,
  onAction,
  onDismiss,
  className,
  ...rest
}: BannerProps) {
  const [hidden, setHidden] = useState(false);
  const refocus = useRef<() => void>(undefined);
  /* on the way out, whether it hides itself or the caller takes it away; before the caller's own effects, so a dialog
     opened by onDismiss finds where to give the focus back */
  useEffect(
    () => () => {
      refocus.current?.();
      refocus.current = undefined;
    },
    [hidden],
  );
  if (hidden) return null;
  return (
    <div
      className={cx('ui-banner', className)}
      {...dataProps({
        type,
        ground,
        'has-action': hasAction,
        closable: closable === 'false' ? closable : undefined,
      })}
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
      {closable !== 'false' && (
        <button
          type="button"
          className="ui-banner__close"
          aria-label="닫기"
          onClick={(e) => {
            refocus.current = keepFocus(e.currentTarget.parentElement!, e);
            setHidden(true);
            onDismiss?.();
          }}
        >
          {uiIcon('close', 's')}
        </button>
      )}
    </div>
  );
}
