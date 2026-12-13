import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 리스트 (List): things of one kind, one row each; its rows are ListItems. Registry: `list` in
    src/lib/ui/topics/basics.ts. */
export interface ListProps extends HTMLAttributes<HTMLUListElement> {
  /** What the rows lead with; each row's own `leadingContent` is that icon or avatar. */
  leading?: 'none' | 'icon' | 'avatar';
  density?: 'regular' | 'compact';
  /** A shown state of a row, for pictures; a live row is selected with ListItem's `selected`. */
  state?: 'default' | 'hover' | 'selected';
  /** The rows: ListItems. */
  children?: ReactNode;
}

export function List({
  leading = 'none',
  density = 'regular',
  state = 'default',
  children,
  className,
  ...rest
}: ListProps) {
  return (
    <ul className={cx('ui-list', className)} {...dataProps({ leading, density, state })} {...rest}>
      {children}
    </ul>
  );
}

/** One row of a List: a button that leads with an icon or avatar, then the title, the meta and a trailing mark. */
export interface ListItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The icon or avatar the row leads with (the list's `leading` says which kind). */
  leadingContent?: ReactNode;
  /** The small mono text after the title (a code, a count). */
  meta?: ReactNode;
  /** What ends the row; by default a chevron, `null` for nothing. */
  trailing?: ReactNode;
  /** The current row (the current place in the side column): written as aria-current="true", as the registry's pick
      does; give `aria-current="page"` instead for a place in the app. */
  selected?: boolean;
  /** A shown state of this row, for pictures. */
  state?: 'default' | 'hover' | 'selected';
  /** The title. */
  children?: ReactNode;
}

export function ListItem({
  leadingContent,
  meta,
  trailing = uiIcon('chevron-right', 's'),
  selected,
  state = 'default',
  children,
  className,
  type = 'button',
  ...rest
}: ListItemProps) {
  return (
    <li>
      <button
        type={type}
        className={cx('ui-list__row', className)}
        {...(state !== 'default' ? { 'data-state': state } : {})}
        {...(selected ? { 'aria-current': true } : {})}
        {...rest}
      >
        {leadingContent}
        <span className="ui-list__title">{children}</span>
        {meta != null && <span className="ui-list__meta">{meta}</span>}
        {trailing}
      </button>
    </li>
  );
}
