import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/empty.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 다 끝낸 빈 화면 (All done): empty because everything was done; it says so and offers what may come next.
    Registry: `all-done` in src/lib/ui/topics/empty.ts. */
export interface AllDoneProps extends HTMLAttributes<HTMLDivElement> {
  layout?: 'stack' | 'row';
  /** The one action, usually a secondary `Button` of size `s` (할 일 더하기). */
  action?: ReactNode;
  /** The line: what was finished. */
  children?: ReactNode;
}

export function AllDone({ layout = 'stack', action, children, className, ...rest }: AllDoneProps) {
  return (
    <div
      className={cx('ui-all-done ui-empty-state', className)}
      {...dataProps({ layout })}
      {...rest}
    >
      <span className="ui-empty-state__icon">{uiIcon('check-circle')}</span>
      <div className="ui-empty-state__body">
        <p className="ui-empty-state__text">{children}</p>
        {action !== undefined && <div className="ui-empty-state__action">{action}</div>}
      </div>
    </div>
  );
}
