import {
  createContext,
  useContext,
  useId,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/navigation.css';
import { cx, dataProps, uiCountWords, uiIcon } from '../../lib/ui/react';
import { DropdownMenu, DropdownMenuItem } from '../dropdown-menu/DropdownMenu';

/** One thing the head can switch to (a project). */
export interface SideNavChoice {
  id: string;
  label: ReactNode;
  /** A line icon; it stands in a small square. */
  icon?: ReactNode;
  /** Where it leads: the row is a link then. */
  href?: string;
}

/** 옆 메뉴 (Side navigation): the labelled side column of an application. A head (the product's mark, name and a line
    under it), a line with the search and a bell, then SideNavGroups of SideNavItems, and a foot (the person, a Person
    with `layout="stack"`, or a SideNavGroup with the settings). What is over the groups and the foot stay; the groups
    scroll. Registry: `side-nav` in src/lib/ui/topics/navigation.ts.
    It is not a `<nav>` itself: in an AppFrame's `side` it stands in the frame's nav; anywhere else put it in one. */
export interface SideNavProps extends HTMLAttributes<HTMLDivElement> {
  /** Where a row's `meta` stands: `one` after the title on the same line, `two` under it. */
  lines?: 'one' | 'two';
  /** A shown state, for pictures; a row takes its own `state`. */
  state?: 'default' | 'hover' | 'pressed' | 'focus' | 'disabled';
  /** `framed`: the head and the search stand in boxes with an edge and the rows are a control high, for a window whose
      panels lie apart (AppFrame's `ground="panels"`). Left out, the look decides, as for an AppFrame. */
  look?: 'plain' | 'framed';
  /** Given, the head is a button that opens the list of what can be switched to (projects). The page opens the list
      itself, unless it gives `choices`. */
  onSwitch?: (e: MouseEvent<HTMLButtonElement>) => void;
  /** Whether the list the page opens with `onSwitch` is open: the head says so to a screen reader. With `choices` it is
      said already. */
  switchOpen?: boolean;
  /** What the page opens with `onSwitch`, for a screen reader: a dialog, a list to choose from, a menu that the arrows
      go through. Left out, nothing is said of it. With `choices` it is said already. */
  switchPopup?: 'dialog' | 'listbox' | 'menu';
  /** What can be switched to: the head is a button that opens this list under itself, with the keys of a menu. */
  choices?: SideNavChoice[];
  /** The id of the current one, which has the tick. */
  choice?: string;
  /** Called with the id of the one pressed. */
  onChoose?: (id: string) => void;
  /** The list's name for a screen reader. */
  choicesLabel?: string;
  /** The product's mark: an icon, drawn on the action ground. */
  mark?: ReactNode;
  /** The product's name. */
  name?: ReactNode;
  /** One quiet line under the name (the office). */
  note?: ReactNode;
  /** The words of the search ('검색'). Given, a row with a magnifier and these words stands over the groups, on no box; a
      press calls `onSearch`, which opens the page's search. */
  search?: ReactNode;
  onSearch?: () => void;
  /** The keys that open the search too ('⌘K'), at the end of its row. */
  searchKeys?: string;
  /** At the end of that line: a bell, an icon-only ghost Button of size `s` with its name and count in `aria-label`, and
      after it a Badge with the count (or a dot), in no other element. */
  bell?: ReactNode;
  /** The way back, over the groups and staying while they scroll: a BackNavigation of type `arrow-label`. */
  back?: ReactNode;
  /** What stays at the foot: the person, or a SideNavGroup (with an `aria-label`) that holds the settings. */
  foot?: ReactNode;
  /** The groups: SideNavGroups. */
  children?: ReactNode;
}

export function SideNav({
  lines = 'one',
  state = 'default',
  look,
  onSwitch,
  switchOpen,
  switchPopup,
  choices,
  choice,
  onChoose,
  choicesLabel = '프로젝트',
  mark,
  name,
  note,
  search,
  onSearch,
  searchKeys,
  bell,
  back,
  foot,
  children,
  className,
  ...rest
}: SideNavProps) {
  const top = search != null || bell != null;
  const head = (
    <>
      {mark != null && <span className="ui-side-nav__mark">{mark}</span>}
      <span className="ui-side-nav__names">
        {name != null && <b className="ui-side-nav__name">{name}</b>}
        {note != null && <span className="ui-side-nav__note">{note}</span>}
      </span>
    </>
  );
  const switcher = (
    <button
      type="button"
      className="ui-side-nav__head"
      aria-haspopup={switchPopup}
      aria-expanded={switchOpen}
      onClick={onSwitch}
    >
      {head}
      <span className="ui-side-nav__more">{uiIcon('chevrons-up-down')}</span>
    </button>
  );
  return (
    <div
      className={cx('ui-side-nav', className)}
      {...dataProps({ lines, state, look })}
      {...(top ? { 'data-has-search': 'true' } : {})}
      {...rest}
    >
      {(mark != null || name != null || note != null) &&
        (choices ? (
          <DropdownMenu className="ui-side-nav__switch" menuLabel={choicesLabel} trigger={switcher}>
            {choices.map((c) => (
              <DropdownMenuItem
                key={c.id}
                href={c.href}
                icon={c.icon}
                role="menuitemradio"
                aria-checked={c.id === choice}
                onClick={() => onChoose?.(c.id)}
              >
                <span className="ui-side-nav__title">{c.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenu>
        ) : onSwitch ? (
          switcher
        ) : (
          <div className="ui-side-nav__head">{head}</div>
        ))}
      {top && (
        <div className="ui-side-nav__top">
          {search != null && (
            <button
              type="button"
              className="ui-side-nav__item ui-side-nav__search"
              onClick={() => onSearch?.()}
            >
              {uiIcon('search')}
              <span className="ui-side-nav__title">{search}</span>
              {searchKeys && <kbd className="ui-side-nav__keys">{searchKeys}</kbd>}
            </button>
          )}
          {bell != null && <span className="ui-side-nav__bell">{bell}</span>}
        </div>
      )}
      {back != null && <div className="ui-side-nav__back">{back}</div>}
      <div className="ui-side-nav__body">{children}</div>
      {foot != null && <div className="ui-side-nav__foot">{foot}</div>}
    </div>
  );
}

/** Whether the rows of the group are things to open (a button each, the current one `aria-current="true"`) or places
    to go (a link each, the current one `aria-current="page"`). */
const Kind = createContext<'page' | 'true'>('page');

/** One group of rows. With a `label` it is named by it; without one, name it with `aria-label` (주 메뉴). */
export interface SideNavGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'role'> {
  /** The group's label, small and quiet over its rows. */
  label?: ReactNode;
  /** One action at the end of the label's line: a ghost Button of size `s` with an icon only, or a short note. */
  action?: ReactNode;
  /** A field over the rows that says which things they are: a Select with an `aria-label`. */
  field?: ReactNode;
  /** The rows: SideNavItems. */
  children?: ReactNode;
}

export function SideNavGroup({
  label,
  action,
  field,
  children,
  className,
  ...rest
}: SideNavGroupProps) {
  const id = useId();
  const named = label != null;
  return (
    <div
      className={cx('ui-side-nav__group', className)}
      role="group"
      aria-labelledby={named ? id : undefined}
      {...rest}
    >
      {(named || action != null) && (
        <div className="ui-side-nav__label">
          <span id={id}>{label}</span>
          {action != null && <span className="ui-side-nav__action">{action}</span>}
        </div>
      )}
      {field != null && <div className="ui-side-nav__field">{field}</div>}
      <ul className="ui-side-nav__list">
        <Kind.Provider value={named ? 'true' : 'page'}>{children}</Kind.Provider>
      </ul>
    </div>
  );
}

/** One row: a place to go (with `href`, a link) or a thing to open (a button). */
export interface SideNavItemProps extends HTMLAttributes<HTMLElement> {
  /** Where the row goes; with it the row is a link, without it a button. */
  href?: string;
  target?: string;
  rel?: string;
  /** The row's icon, before its title. */
  icon?: ReactNode;
  /** A quiet line of the row (a code, a phase): after the title or under it, as the SideNav's `lines` says. A code
      in it is given as `<span className="ui-mono">`. */
  meta?: ReactNode;
  /** What ends the row: a number is a count, shown as digits and read with `countLabel`; anything else (a tick with
      its hidden word) is drawn as given. */
  count?: ReactNode;
  /** The words of a count for a screen reader; by default `${n}개`. */
  countLabel?: (n: number) => string;
  /** The current row: `aria-current="page"` on a place of an unlabelled group, `"true"` on a thing of a labelled
      one. Give `aria-current` yourself to say otherwise. */
  current?: boolean;
  /** The row cannot be used now. Written as aria-disabled="true", so it stays focusable; a press does nothing. */
  disabled?: boolean;
  /** A shown state, for pictures. */
  state?: 'default' | 'hover' | 'pressed' | 'focus' | 'disabled';
  /** The title. */
  children?: ReactNode;
}

/** A press on a row that cannot be used: nothing happens, and it goes no further. */
const stop = (e: MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

export function SideNavItem(props: SideNavItemProps) {
  return sideNavRow(props, useContext(Kind));
}

/** @internal A row drawn for its group's kind, apart from SideNavItem so a test can press it without a DOM. */
export function sideNavRow(
  {
    href,
    target,
    rel,
    icon,
    meta,
    count,
    countLabel,
    current = false,
    disabled = false,
    state = 'default',
    children,
    className,
    onClick,
    ...rest
  }: SideNavItemProps,
  kind: 'page' | 'true',
) {
  const off = disabled || state === 'disabled';
  const title = <span className="ui-side-nav__title">{children}</span>;
  const shared = {
    ...rest,
    className: cx('ui-side-nav__item', className),
    ...(current ? { 'aria-current': rest['aria-current'] ?? kind } : {}),
    ...(state !== 'default' ? { 'data-state': state } : {}),
    ...(off ? { 'aria-disabled': true } : {}),
    onClick: off ? stop : onClick,
  };
  const inner = (
    <>
      {icon}
      {meta != null ? (
        <span className="ui-side-nav__text">
          {title}
          <span className="ui-side-nav__meta">{meta}</span>
        </span>
      ) : (
        title
      )}
      {count != null && count !== false && (
        <span className="ui-side-nav__count">{uiCountWords(count, countLabel)}</span>
      )}
    </>
  );
  return (
    <li>
      {href !== undefined ? (
        <a href={href} target={target} rel={rel} {...shared}>
          {inner}
        </a>
      ) : (
        <button type="button" {...shared}>
          {inner}
        </button>
      )}
    </li>
  );
}
