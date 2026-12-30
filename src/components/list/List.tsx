import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useId,
  useMemo,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 리스트 (List): things of one kind, one row each; its rows are ListItems. Registry: `list` in
    src/lib/ui/topics/basics.ts. */
export interface ListProps extends HTMLAttributes<HTMLUListElement> {
  /** What the rows lead with; each row's own `leadingContent` is that icon or avatar. `square`: the icon stands in a
      small square with an edge (an account, a place money lies). */
  leading?: 'none' | 'icon' | 'avatar' | 'square';
  density?: 'regular' | 'compact';
  /** A shown state of a row, for pictures; a live row is selected with ListItem's `selected`, made unavailable with
      its `disabled`. */
  state?: 'default' | 'hover' | 'selected' | 'disabled';
  /** `button`: each row is a button (it opens or picks the thing). `plain`: a row is not a button; what is pressed is
      its own `action` at the end, so no button sits inside another. `field`: the same rows, where one with a
      `field` keeps its title as the field's name before it; rows without a field may stand among them. */
  row?: 'button' | 'plain' | 'field';
  /** `one`: the meta beside the title. `two`: the meta under the title, so a long meta (a tag, a face, a name) never
      narrows the title. `after`: a short meta (the last digits of a number) right after the title, for rows that end
      with an `amount`. */
  lines?: 'one' | 'two' | 'after';
  /** Whether titles have a `<mark>` (the part a search matched), written as data-has-match, for pictures (no rule reads
      it). */
  hasMatch?: 'false' | 'true';
  /** In a list with `row="field"`, how wide the names before the fields are. `fixed`: 30% of the row, 12rem at most.
      `longest`: as wide as the longest name, up to 40% of the list; a longer one is cut with an ellipsis, so give its
      field the whole name (`aria-label`). The rows then lie in shared columns: give `leadingContent` and `trailing`
      one element each, no bare text. */
  nameWidth?: 'fixed' | 'longest';
  /** `two`: a title longer than its line goes on in a second one, for a narrow screen; with `lines="two"` the few facts
      stand under it, and a CompletionMeter among them (`aria-label` its name) in their line. A title that is a `Link`
      stays on one line. */
  titleLines?: 'one' | 'two';
  /** `true`: the words of the rows stand on the edges of the text around the list, and a row's ground hangs over them
      at both sides, for a list right on the page. Needs a margin of space/3 or more at both. */
  flush?: 'false' | 'true';
  /** The rows: ListItems. */
  children?: ReactNode;
}

/** The list's row form, for its ListItems. */
const Form = createContext<{ row: 'button' | 'plain' | 'field'; lines: 'one' | 'two' | 'after' }>({
  row: 'button',
  lines: 'one',
});

export function List({
  leading = 'none',
  density = 'regular',
  state = 'default',
  row = 'button',
  lines = 'one',
  hasMatch = 'false',
  nameWidth = 'fixed',
  titleLines = 'one',
  flush = 'false',
  children,
  className,
  ...rest
}: ListProps) {
  const form = useMemo(() => ({ row, lines }), [row, lines]);
  return (
    <ul
      className={cx('ui-list', className)}
      {...dataProps({
        leading,
        density,
        state,
        row,
        lines,
        'has-match': hasMatch,
        'name-width': nameWidth,
        'title-lines': titleLines === 'two' ? 'two' : undefined,
        flush: flush === 'true' ? 'true' : undefined,
      })}
      {...rest}
    >
      <Form.Provider value={form}>{children}</Form.Provider>
    </ul>
  );
}

/** One row of a List: a button that leads with an icon or avatar, then the title, the meta and a trailing mark. In a
    List with `row="plain"` the row is not a button but a div that ends with its `action`: the button's own attributes
    and onClick are not passed to it (what is pressed is the action). With `lines="two"` the meta is under the
    title. */
export interface ListItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The row cannot be chosen. Written as aria-disabled="true", not the button's own disabled: the row stays
      focusable so its `reason` is reached and read with it (the registry's state `disabled`). A press calls no
      onClick and goes no further, as a disabled button's would not. Its trailing mark is a lock unless `trailing` is
      given. In a plain row it is the `action` that is unavailable: it gets aria-disabled="true", is described by the
      reason, and a press on it does nothing. */
  disabled?: boolean;
  /** One line under the title saying why the row cannot be chosen (the registry's part `reason`). */
  reason?: ReactNode;
  /** The icon or avatar the row leads with (the list's `leading` says which kind). */
  leadingContent?: ReactNode;
  /** The small quiet text after the title (a code, a count), in the text face with tabular figures; a code in it is
      given as `<span className="ui-mono">`. */
  meta?: ReactNode;
  /** The amount at the row's end, on one right edge down the list, in ink with tabular figures; before `trailing`. */
  amount?: ReactNode;
  /** What ends the row; by default a chevron (a lock when disabled), `null` for nothing. A plain row has none unless
      given. */
  trailing?: ReactNode;
  /** In a plain row: what is pressed at its end, usually a ghost `Button` of size `s` (연결, 해제). */
  action?: ReactNode;
  /** In a plain row: a field that takes the title's place and fills the row (a name being written). In a list with
      `row="field"` the title stands before it as its name, and the `reason` under it. Give it its own name
      (`aria-label`; the title's words where it has one). */
  field?: ReactNode;
  /** The current row (the current place in the side column): written as aria-current="true", as the registry's pick
      does; give `aria-current="page"` instead for a place in the app. */
  selected?: boolean;
  /** A shown state of this row, for pictures. */
  state?: 'default' | 'hover' | 'selected' | 'disabled';
  /** The title; in a list with `row="field"`, the name of the row's `field`. A `<mark>` in it, or in the meta, is the
      part a search matched. */
  children?: ReactNode;
}

export function ListItem(props: ListItemProps) {
  return listRow(props, useContext(Form), useId());
}

/** A press on something unavailable: nothing happens, and it goes no further. */
const stop = (e: MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

/** @internal A row drawn for the list's form, apart from ListItem so a test can press it without a DOM. */
export function listRow(
  {
    leadingContent,
    meta,
    amount,
    trailing,
    selected,
    disabled = false,
    reason,
    action,
    field,
    state = 'default',
    children,
    className,
    type = 'button',
    onClick,
    onClickCapture,
    ...rest
  }: ListItemProps,
  { row, lines }: { row: 'button' | 'plain' | 'field'; lines: 'one' | 'two' | 'after' },
  id: string,
) {
  const off = disabled || state === 'disabled';
  const plain = row !== 'button';
  const named = row === 'field' && field != null;
  const why = plain && off && reason != null && (field == null || named) ? `${id}-why` : undefined;
  const title = <span className="ui-list__title">{children}</span>;
  const metaEl = meta != null && <span className="ui-list__meta">{meta}</span>;
  const amountEl = amount != null && <span className="ui-list__amount">{amount}</span>;
  const reasonEl = reason != null && (
    <span className="ui-list__reason" id={why}>
      {reason}
    </span>
  );
  const two = lines === 'two';
  const under = (two && meta != null) || reason != null;
  const text = under ? (
    <span className="ui-list__text">
      {title}
      {two && metaEl}
      {reasonEl}
    </span>
  ) : (
    title
  );
  if (plain) {
    // what only a button has is left off the div
    const {
      autoFocus,
      form,
      formAction,
      formEncType,
      formMethod,
      formNoValidate,
      formTarget,
      name,
      value,
      ...own
    } = rest;
    const act =
      off && isValidElement(action)
        ? cloneElement(action as ReactElement<Record<string, unknown>>, {
            'aria-disabled': true,
            ...(why ? { 'aria-describedby': why } : {}),
            onClick: stop,
          })
        : action;
    return (
      <li>
        <div
          {...(own as HTMLAttributes<HTMLDivElement>)}
          className={cx('ui-list__row', className)}
          {...(state !== 'default' ? { 'data-state': state } : {})}
          {...(selected ? { 'aria-current': true } : {})}
        >
          {leadingContent}
          {named && children != null && children !== false && children !== '' && title}
          {field != null ? (
            <span className="ui-list__field">
              {field}
              {named && reasonEl}
            </span>
          ) : (
            text
          )}
          {field == null && !two && metaEl}
          {amountEl}
          {act != null && <span className="ui-list__action">{act}</span>}
          {trailing}
        </div>
      </li>
    );
  }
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
        onClick={off ? stop : onClick}
        onClickCapture={off ? undefined : onClickCapture}
      >
        {leadingContent}
        {text}
        {!two && metaEl}
        {amountEl}
        {trailing === undefined ? uiIcon(off ? 'lock' : 'chevron-right', 's') : trailing}
      </button>
    </li>
  );
}
