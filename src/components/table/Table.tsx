import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactNode,
  TableHTMLAttributes,
  TdHTMLAttributes,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 테이블 (Table): values to compare across and down, in a frame that scrolls. Its header row is TableHeads, its rows
    TableRows of TableCells. Registry: `table` in src/lib/ui/topics/basics.ts. */
export interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  density?: 'regular' | 'compact';
  /** A shown state of a row, for pictures; a live row is selected with TableRow's `selected`. */
  state?: 'default' | 'hover' | 'selected';
  /** The cells of the header row: TableHeads. */
  headerRow?: ReactNode;
  /** The rows: TableRows. */
  children?: ReactNode;
}

/** The root is the scrolling frame (div.ui-table-wrap), as in the registry: className goes there (a width or margin
    acts on the frame); the rest goes to the table. */
export function Table({
  density = 'regular',
  state = 'default',
  headerRow,
  children,
  className,
  ...rest
}: TableProps) {
  return (
    <div className={cx('ui-table-wrap', className)}>
      <table className="ui-table" {...dataProps({ density, state })} {...rest}>
        {headerRow != null && (
          <thead>
            <tr>{headerRow}</tr>
          </thead>
        )}
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** One header cell. As the registry draws it, its label is a button that sorts by the column, with a sort mark. A head
    with no label (a column of row actions or checkboxes) is a plain empty cell with no sort control. */
export interface TableHeadProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /** A column of numbers: right-aligned. */
  num?: boolean;
  /** The order the rows are sorted by this column, if they are. */
  sort?: 'ascending' | 'descending';
  /** Called when the label is pressed; the caller sorts its rows. */
  onSort?: () => void;
  children?: ReactNode;
}

export function TableHead({ num, sort, onSort, onClick, children, ...rest }: TableHeadProps) {
  if (children == null || children === '') return <th {...(num ? { 'data-type': 'num' } : {})} />;
  return (
    <th {...(num ? { 'data-type': 'num' } : {})} {...(sort ? { 'aria-sort': sort } : {})}>
      <button
        type="button"
        onClick={(e) => {
          onClick?.(e);
          onSort?.();
        }}
        {...rest}
      >
        {children}
      </button>
    </th>
  );
}

/** One row of the table's body. */
export interface TableRowProps extends HTMLAttributes<HTMLTableRowElement> {
  /** The chosen row: drawn as selected and marked aria-selected. */
  selected?: boolean;
  /** A shown state of this row, for pictures. */
  state?: 'default' | 'hover' | 'selected';
  children?: ReactNode;
}

export function TableRow({ selected, state = 'default', children, ...rest }: TableRowProps) {
  const shown = selected ? 'selected' : state;
  return (
    <tr
      {...(shown !== 'default' ? { 'data-state': shown } : {})}
      {...(selected ? { 'aria-selected': true } : {})}
      {...rest}
    >
      {children}
    </tr>
  );
}

/** One cell of a row. */
export interface TableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /** A number: right-aligned in mono figures. */
  num?: boolean;
  children?: ReactNode;
}

export function TableCell({ num, children, ...rest }: TableCellProps) {
  return (
    <td {...(num ? { 'data-type': 'num' } : {})} {...rest}>
      {children}
    </td>
  );
}
