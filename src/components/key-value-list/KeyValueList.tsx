import type { ComponentPropsWithRef, HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** One field: its name and its value. */
export interface KeyValueRow {
  /** Kept across renders; the index when left out. */
  id?: string;
  /** An icon before the name (`uiIcon(…)`); give one to every row or to none. */
  icon?: ReactNode;
  /** The field's name. */
  label: ReactNode;
  /** The value: text, a status sign, a face, or a ValueButton where it can be changed. Left out or empty, it is written as a dash, so a missing field reads as missing. */
  value?: ReactNode;
  /** Set the value in mono: for a code or an identifier only (a scale or a date is a figure, in the text face). */
  mono?: boolean;
}

/** 이름-값 목록 (Key-value list): the fields of one thing, a name and a value per row, the values in one column.
    Registry: `key-value-list` in src/lib/ui/topics/basics.ts. */
export interface KeyValueListProps extends Omit<HTMLAttributes<HTMLDListElement>, 'children'> {
  /** Where the values sit in their column. */
  align?: 'start' | 'end';
  /** A hair line between rows, or none. */
  rules?: 'hair' | 'none';
  density?: 'regular' | 'compact';
  /** `2`: two columns where the list itself is wide enough, read down the first and then down the second; one
      column in the same order where it is narrow. The later half of the fields is the second column's. */
  columns?: '1' | '2';
  /** `strip`: the few facts of a screen side by side, each value under its small name, with no lines; two beside each
      other where the strip is narrow. It takes the width of its place: in a box that fits its content (inline-flex,
      `width: fit-content`) give it a width. `align`, `rules`, `density` and `columns` are the rows' only. */
  layout?: 'rows' | 'strip';
  /** Whether the names have icons, written as data-has-icon, for pictures (no rule reads it). It is worked out from the
      `items`. */
  hasIcon?: 'false' | 'true';
  /** The fields, top to bottom. */
  items: KeyValueRow[];
}

const isEmpty = (v: ReactNode) => v == null || v === '' || v === false;

export function KeyValueList({
  align = 'start',
  rules = 'hair',
  density = 'regular',
  columns = '1',
  layout = 'rows',
  hasIcon,
  items,
  className,
  ...rest
}: KeyValueListProps) {
  return (
    <dl
      className={cx('ui-key-value-list', className)}
      {...dataProps({
        align,
        rules,
        density,
        columns,
        layout: layout === 'strip' ? layout : undefined,
        'has-icon':
          (hasIcon ?? String(items.some((it) => !isEmpty(it.icon)))) === 'true'
            ? 'true'
            : undefined,
      })}
      {...rest}
    >
      {items.map(({ id, icon, label, value, mono }, i) => {
        const empty = isEmpty(value);
        return (
          <div
            key={id ?? String(i)}
            className="ui-key-value-list__row"
            {...(columns === '2' && i >= Math.ceil(items.length / 2) ? { 'data-column': '2' } : {})}
          >
            <dt className="ui-key-value-list__key">
              {isEmpty(icon) ? (
                label
              ) : (
                <>
                  {icon}
                  <span>{label}</span>
                </>
              )}
            </dt>
            <dd
              className={cx('ui-key-value-list__value', mono && !empty && 'ui-mono')}
              {...(empty ? { 'data-empty': '' } : {})}
            >
              {empty ? '–' : value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** A value of the strip that can be changed: it looks as the others until the pointer or the focus is on it (under a
    finger its arrow always shows). Give it to a DropdownMenu as its `trigger`. */
export interface ValueButtonProps extends ComponentPropsWithRef<'button'> {
  /** The field's name (상태): the button is read as `상태 바꾸기 진행 중`. */
  name: string;
}

export function ValueButton({
  name,
  children,
  className,
  type = 'button',
  ...rest
}: ValueButtonProps) {
  return (
    <button type={type} className={cx('ui-key-value-list__button', className)} {...rest}>
      <span className="ui-vh">{`${name} 바꾸기 `}</span>
      {children}
      {uiIcon('chevron-down', 's')}
    </button>
  );
}
