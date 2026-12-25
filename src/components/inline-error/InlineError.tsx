import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

const signs: Record<string, string> = { error: 'alert', success: 'check' };

/** 인라인 오류 (Inline error): the line under a field that says what is wrong, right, or wanted. Registry:
    `inline-error` in src/lib/ui/topics/feedback.ts. An error and a success carry their sign; a hint has none.
    Point the field's `aria-describedby` at its `id`, and set the field's `aria-invalid` on an error. An `action` is a
    text button after the message (`onAction`), for a fault that is mended by a press: signing in, sending again. */
export interface InlineErrorProps extends HTMLAttributes<HTMLSpanElement> {
  type?: 'error' | 'success' | 'hint';
  /** `true` when there is an `action`; it need not be given. */
  hasAction?: 'false' | 'true';
  /** The message. */
  children?: ReactNode;
  /** The label of the button after the message. */
  action?: ReactNode;
  onAction?: () => void;
}

export function InlineError({
  type = 'error',
  action,
  hasAction = action ? 'true' : 'false',
  onAction,
  children,
  className,
  ...rest
}: InlineErrorProps) {
  const act = hasAction === 'true' && action;
  const text = (
    <>
      {signs[type] && uiIcon(signs[type], 's')}
      {children}
    </>
  );
  return (
    <span
      className={cx('ui-inline-error', className)}
      {...dataProps({ type, 'has-action': act ? 'true' : undefined })}
      {...rest}
    >
      {act ? <span className="ui-inline-error__message">{text}</span> : text}
      {act && (
        <button type="button" className="ui-inline-error__action" onClick={onAction}>
          {action}
        </button>
      )}
    </span>
  );
}
