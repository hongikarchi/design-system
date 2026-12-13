import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 태그 (Tag): a kind or a state put on a thing; not pressed. Registry: `tag` in src/lib/ui/topics/basics.ts. */
export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  /** The tone; every tone but neutral carries its sign, drawn by the component (a state colour never comes alone). */
  tone?: 'neutral' | 'ok' | 'warn' | 'danger' | 'info';
  /** The label. */
  children?: ReactNode;
}

/** The sign of each tone, as the registry's tag draws it. */
const signs: Record<string, string> = {
  ok: 'check',
  warn: 'alert',
  danger: 'x-circle',
  info: 'info',
};

export function Tag({ tone = 'neutral', children, className, ...rest }: TagProps) {
  const sign = signs[tone];
  return (
    <span className={cx('ui-tag', className)} {...dataProps({ tone })} {...rest}>
      {sign && uiIcon(sign)}
      {children}
    </span>
  );
}
