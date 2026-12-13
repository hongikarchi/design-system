import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** The status of a work item: four open ones and closed. */
export type WorkStatus = 'todo' | 'doing' | 'review' | 'blocked' | 'closed';

/** The sign of each status, as the registry's status tag draws it. */
export const statusSigns: Record<WorkStatus, string> = {
  todo: 'circle',
  doing: 'clock',
  review: 'eye',
  blocked: 'x-circle',
  closed: 'check-circle',
};

/** The word of each status, as the registry writes it. */
export const statusWords: Record<WorkStatus, string> = {
  todo: '할 일',
  doing: '진행 중',
  review: '검토 중',
  blocked: '막힘',
  closed: '닫힘',
};

/** 작업 상태 태그 (Status tag): the status of one work item; the word, its sign and its hue always come together; not
    pressed. Registry: `status-tag` in src/lib/ui/topics/basics.ts. */
export interface StatusTagProps extends HTMLAttributes<HTMLSpanElement> {
  status?: WorkStatus;
  /** The label; by default (or when empty) the status word. */
  children?: ReactNode;
}

export function StatusTag({ status = 'todo', children, className, ...rest }: StatusTagProps) {
  return (
    <span className={cx('ui-status-tag', className)} {...dataProps({ status })} {...rest}>
      {uiIcon(statusSigns[status] ?? 'circle')}
      {children === '' || children == null ? statusWords[status] : children}
    </span>
  );
}
