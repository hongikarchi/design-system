import {
  type ButtonHTMLAttributes,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { uiCountWords, cx, dataProps, uiIcon } from '../../lib/ui/react';

/** One row of a tree: a leaf, or a branch when it has children. */
export interface TreeNode {
  /** Kept across renders to remember which branches are open; the label when left out. */
  id?: string;
  label: ReactNode;
  /** The small mono number at the end of a branch's row; by default the number of its children. A number is shown
      as digits and read with the tree's `countLabel` words; anything else is shown and read as given. */
  count?: ReactNode;
  children?: TreeNode[];
  /** The current row (the current place): written as aria-current="true". */
  selected?: boolean;
  /** Whether a branch starts open; the tree's `expanded` when left out. */
  expanded?: boolean;
  /** The icon the row leads with; a folder for a branch and a file for a leaf when left out. */
  icon?: ReactNode;
  /** More attributes for the row's button (data-*, aria-*), such as where a press leads. */
  rowProps?: ButtonHTMLAttributes<HTMLButtonElement> & Record<`data-${string}`, string | undefined>;
}

/** 트리 뷰 (Tree view): rows that open the rows under them, indented one step per level. Registry: `tree-view` in
    src/lib/ui/topics/list-views.ts. */
export interface TreeViewProps extends Omit<HTMLAttributes<HTMLUListElement>, 'children'> {
  /** Whether a branch starts open when its node does not say. Opening and closing is the tree's own state. */
  expanded?: 'true' | 'false';
  /** A shown state, for pictures, drawn on the selected row (or the first leaf); on a live screen hover comes from CSS
      and selection from the nodes' `selected`. */
  state?: 'default' | 'hover' | 'selected';
  /** The rows, nested. */
  items: TreeNode[];
  /** Called when a row is pressed, with its node and the nodes above it; a branch also opens or closes. */
  onRowPress?: (node: TreeNode, path: TreeNode[]) => void;
  /** The words a branch's count is read with (3개, 3장); the digits alone are what is shown. A string, as it is
      hidden text. */
  countLabel?: (count: number) => string;
}

const keyOf = (n: TreeNode, at: string) => `${at}/${n.id ?? String(n.label)}`;

/** The row a shown state is drawn on: the selected one, else the first leaf. */
function stateRow(items: TreeNode[]): TreeNode | undefined {
  const all: TreeNode[] = [];
  const walk = (list: TreeNode[]) =>
    list.forEach((n) => {
      all.push(n);
      if (n.children) walk(n.children);
    });
  walk(items);
  return all.find((n) => n.selected) ?? all.find((n) => !n.children?.length);
}

export function TreeView({
  expanded = 'true',
  state = 'default',
  items,
  onRowPress,
  countLabel,
  className,
  onKeyDown,
  ...rest
}: TreeViewProps) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const marked = state !== 'default' ? stateRow(items) : undefined;

  const rows = (list: TreeNode[], depth: number, at: string, path: TreeNode[]): ReactNode =>
    list.map((n) => {
      const key = keyOf(n, at);
      const branch = !!n.children?.length;
      const isOpen = open[key] ?? n.expanded ?? expanded === 'true';
      return (
        <li key={key}>
          <button
            type="button"
            className="ui-tree-view__row"
            style={{ '--_depth': depth } as CSSProperties}
            {...(branch ? { 'aria-expanded': isOpen } : { 'data-leaf': '' })}
            {...(n.selected ? { 'aria-current': 'true' as const } : {})}
            {...(n === marked ? { 'data-state': state } : {})}
            {...n.rowProps}
            onClick={(e) => {
              n.rowProps?.onClick?.(e);
              if (branch) setOpen((o) => ({ ...o, [key]: !isOpen }));
              onRowPress?.(n, path);
            }}
          >
            <span className="ui-tree-view__chev">{branch && uiIcon('chevron-right')}</span>
            {n.icon ?? uiIcon(branch ? 'folder' : 'file')}
            <span className="ui-tree-view__name">{n.label}</span>
            {branch && (
              <span className="ui-tree-view__count">
                {uiCountWords(n.count ?? n.children!.length, countLabel)}
              </span>
            )}
          </button>
          {branch && (
            <ul role="group" hidden={!isOpen}>
              {rows(n.children!, depth + 1, key, [...path, n])}
            </ul>
          )}
        </li>
      );
    });

  /* arrow keys: down and up move between the rows that show, right opens a branch, left closes it */
  const keys = (e: KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(e);
    const r = (e.target as HTMLElement).closest<HTMLButtonElement>('.ui-tree-view__row');
    if (!r || e.defaultPrevented) return;
    const shown = [
      ...e.currentTarget.querySelectorAll<HTMLButtonElement>('.ui-tree-view__row'),
    ].filter((x) => !x.closest('[hidden]'));
    const i = shown.indexOf(r);
    const was = r.getAttribute('aria-expanded');
    const to =
      e.key === 'ArrowDown'
        ? shown[i + 1]
        : e.key === 'ArrowUp'
          ? shown[i - 1]
          : (e.key === 'ArrowRight' && was === 'false') || (e.key === 'ArrowLeft' && was === 'true')
            ? r
            : undefined;
    if (!to) return;
    e.preventDefault();
    if (to === r) r.click();
    else to.focus();
  };

  return (
    <ul
      className={cx('ui-tree-view', className)}
      role="tree"
      {...dataProps({ expanded, state })}
      onKeyDown={keys}
      {...rest}
    >
      {rows(items, 0, '', [])}
    </ul>
  );
}
