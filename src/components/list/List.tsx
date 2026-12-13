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
  /** A shown state of a row, for pictures; a live row is selected with ListItem's `selected`, made unavailable with
      its `disabled`. */
  state?: 'default' | 'hover' | 'selected' | 'disabled';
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
  /** The row cannot be chosen. Written as aria-disabled="true", not the button's own disabled: the row stays
      focusable so its `reason` is reached and read with it (the registry's state `disabled`). A press calls no
      onClick. Its trailing mark is a lock unless `trailing` is given. */
  disabled?: boolean;
  /** One line under the title saying why the row cannot be chosen (the registry's part `reason`). */
  reason?: ReactNode;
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
  state?: 'default' | 'hover' | 'selected' | 'disabled';
  /** The title. */
  children?: ReactNode;
}

export function ListItem({
  leadingContent,
  meta,
  trailing,
  selected,
  disabled = false,
  reason,
  state = 'default',
  children,
  className,
  type = 'button',
  onClick,
  onClickCapture,
  ...rest
}: ListItemProps) {
  const off = disabled || state === 'disabled';
  const title = <span className="ui-list__title">{children}</span>;
  /* rest first, so nothing the caller passes undoes an unavailable row: it is always a plain button, says
     aria-disabled, and a press does nothing (not even submit a form) */
  return (
    <li>
      <button
        {...rest}
        type={off ? 'button' : type}
        className={cx('ui-list__row', className)}
        {...(state !== 'default' ? { 'data-state': state } : {})}
        {...(off ? { 'aria-disabled': true } : {})}
        {...(selected ? { 'aria-current': true } : {})}
        onClick={off ? (e) => e.preventDefault() : onClick}
        onClickCapture={off ? undefined : onClickCapture}
      >
        {leadingContent}
        {reason != null ? (
          <span className="ui-list__text">
            {title}
            <span className="ui-list__reason">{reason}</span>
          </span>
        ) : (
          title
        )}
        {meta != null && <span className="ui-list__meta">{meta}</span>}
        {trailing === undefined ? uiIcon(off ? 'lock' : 'chevron-right', 's') : trailing}
      </button>
    </li>
  );
}
