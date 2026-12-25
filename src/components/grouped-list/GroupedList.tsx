import { useId, useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { uiCountWords, cx, dataProps } from '../../lib/ui/react';
import { wireStickyHead } from '../../lib/ui/sticky-head';

/** One row: its key, its title and its meta (a time, a date, quiet in tabular figures; with `lines="two"` under the title). */
export interface GroupedListRow {
  id: string;
  title: ReactNode;
  /** The icon the row leads with. */
  icon?: ReactNode;
  meta?: ReactNode;
  /** The value at the row's end, after the title and its meta (an amount, a size): right-aligned in tabular figures
      (ui-tabular), so the values of stacked rows line up. Kept out of the meta, which is for a time or a note. An empty
      string is no value. */
  value?: ReactNode;
  /** Where the row goes. In a `button` list the row is then a link (<a>) and not a button; in a `plain` list the
      title is the link. */
  href?: string;
  /** In a `plain` list: what is pressed at the row's end, a button part of size `s` (an icon-only or a text ghost
      `Button`, a `Kebab`, also as what opens a menu). One that is an icon alone may be on some rows only, one to a row:
      the others keep its room, so the values line up. A button of words is as wide as its words: with values, end every
      row with the same one. */
  action?: ReactNode;
  /** A mark that is not pressed, last in the row (a `Badge` dot for something new, an icon). Give it words for a screen
      reader: hidden ones (`ui-vh`) beside it, inside the same node. It may be on some rows only: the others keep its
      room (that of a dot or an icon), so the values line up. */
  trailing?: ReactNode;
  /** The row's own data attributes (`'data-id': 'a101'`), written on the row element. */
  [data: `data-${string}`]: string | number | boolean | undefined;
}

/** One group: its heading and its rows. `expanded: false` starts it closed. */
export interface GroupedListGroup {
  id: string;
  /** The heading; it may hold a `Tag` after its words, drawn in the text face. */
  title: ReactNode;
  /** A short note under the heading (the registry's part `note`); a folding heading is described by it, and it stays
      when the group is closed. */
  note?: ReactNode;
  rows: GroupedListRow[];
  /** The line shown where the rows would be while `rows` is empty (이날 연 도면이 없습니다). Left out, an empty group is
      its heading alone. */
  empty?: ReactNode;
  /** What ends the group after its rows: a small `Button` (더 보기). It folds away with them. */
  more?: ReactNode;
  /** How many the heading says there are, where not all of them are in `rows` (the rest waits for `more`). */
  count?: number;
  expanded?: boolean;
  /** The group's own data attributes (`'data-stage': 'review'`), written on its section. */
  [data: `data-${string}`]: string | number | boolean | undefined;
}

/** whether a row's value (or its mark, or a group's empty line) is drawn: left out, null and the empty string are none
    (as in the registry) */
const hasIt = (v: ReactNode) => v != null && v !== '' && v !== false;

/** only the data-* of a loosely typed object */
const dataOf = (o: object) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith('data-')));

/** 그룹 리스트 (Grouped list): a long list in groups (today, yesterday), each under a heading with its count that
    closes and opens it. Registry: `grouped-list` in src/lib/ui/topics/list-views.ts. The caller gives it a height to
    scroll in; with `header="sticky"` each heading stays on top while its rows scroll. The root is a scrolling region,
    reachable by Tab so it can be scrolled from the keyboard: name it with `aria-label`. Where the page scrolls and not
    the list, say so with `scroll="page"`. */
export interface GroupedListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  header?: 'sticky' | 'plain';
  /** `button`: each row is pressed (a button, or a link with `href`). `plain`: a row is not pressed; what is pressed is
      its own `action` at the end (and its title, when it has `href`), so no button sits inside another. */
  row?: 'button' | 'plain';
  /** What a heading can do (a group's own `expanded` is its state). `true`: each heading is a button that closes and
      opens its group. `false`: a plain heading; every group stays open. */
  fold?: 'true' | 'false';
  /** Whether a heading has the number of its rows at its end. `false` where the number already stands elsewhere (on a
      filter, a tab) or says nothing. */
  count?: 'true' | 'false';
  /** `one`: the meta beside the title. `two`: the meta under the title, in the text face, up to two lines, so a long
      meta is not cut at once and never narrows the title (the title itself stays one line). */
  lines?: 'one' | 'two';
  /** Whether the groups have notes, written as data-has-note, for pictures (no rule reads it). It is worked out from
      the groups' `note`; a value given here only changes the attribute. */
  hasNote?: 'false' | 'true';
  /** Whether the rows have values at their ends, written as data-has-value, for pictures (no rule reads it). It is
      worked out from the rows' `value`; a value given here only changes the attribute. */
  hasValue?: 'false' | 'true';
  /** Whether rows end with a mark, written as data-has-trailing, for pictures (no rule reads it). It is worked out from
      the rows' `trailing`; a value given here only changes the attribute. */
  hasTrailing?: 'false' | 'true';
  /** Whether a group shows its empty line, written as data-has-empty, for pictures (no rule reads it). It is worked out
      from the groups; a value given here only changes the attribute. */
  hasEmpty?: 'false' | 'true';
  /** What the headings stand on. `quiet`: a quiet band where they stay in view, in the third grey. `page`: the page's
      own ground, in the second grey, so a heading that stays is no band. */
  ground?: 'quiet' | 'page';
  /** How far apart the groups stand: `m`, as the parts of a screen do. */
  gap?: 's' | 'm';
  /** What scrolls. `own`: the list, in the height the caller gives it; it is a stop for Tab, without which not every
      browser lets the keyboard scroll a list whose rows are not pressed. `page`: the screen or pane the list stands
      in; the list is no stop, and a heading that stays goes up to that box's top edge, over its padding
      (`--screen-pad-top`). Not for a list with a height and a scroll of its own. */
  scroll?: 'own' | 'page';
  /** The words a heading's count is read with (3개, 도면 3장); the digits alone are what is shown. A string, as it is
      hidden text. */
  countLabel?: (count: number) => string;
  /** The groups, in order. */
  groups: GroupedListGroup[];
  /** The current row's id, written as aria-current="true". Given, the selection is controlled; left out, the list
      keeps its own, starting at `defaultSelected`. */
  selected?: string;
  defaultSelected?: string;
  /** Called with the id of the row pressed. A `plain` row is not pressed (its action and its title link are the
      caller's), so it calls nothing and the current row moves only with `selected`. */
  onSelectedChange?: (id: string) => void;
}

export function GroupedList({
  header = 'sticky',
  row = 'button',
  fold = 'true',
  count = 'true',
  lines = 'one',
  hasNote,
  hasValue,
  hasTrailing,
  hasEmpty,
  ground = 'quiet',
  gap = 's',
  scroll = 'own',
  countLabel,
  groups,
  selected,
  defaultSelected,
  onSelectedChange,
  className,
  ...rest
}: GroupedListProps) {
  const base = useId();
  const [own, setOwn] = useState(defaultSelected);
  const current = selected ?? own;
  const [closed, setClosed] = useState(
    () => new Set(groups.filter((g) => g.expanded === false).map((g) => g.id)),
  );
  const toggle = (id: string) =>
    setClosed((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const pick = (id: string) => {
    if (selected === undefined) setOwn(id);
    onSelectedChange?.(id);
  };
  const isEmpty = (g: GroupedListGroup) => g.rows.length === 0 && hasIt(g.empty);
  return (
    <div
      className={cx('ui-grouped-list', className)}
      {...dataProps({
        header,
        row,
        fold,
        count,
        lines,
        'has-note': hasNote ?? String(groups.some((g) => g.note != null)),
        'has-value': hasValue ?? String(groups.some((g) => g.rows.some((r) => hasIt(r.value)))),
        'has-trailing':
          hasTrailing ?? String(groups.some((g) => g.rows.some((r) => hasIt(r.trailing)))),
        'has-empty': hasEmpty ?? String(groups.some(isEmpty)),
        ground,
        gap,
        scroll,
      })}
      tabIndex={scroll === 'own' ? 0 : undefined}
      role="region"
      {...rest}
    >
      {groups.map((g) => {
        const folds = fold !== 'false';
        const open = !folds || !closed.has(g.id);
        // shown as digits, read with its unit: a heading is not read as a bare number
        const countEl = count === 'true' && (
          <span className="ui-grouped-list__count">
            {uiCountWords(g.count ?? g.rows.length, countLabel)}
          </span>
        );
        const noteId = g.note != null ? `${base}-${g.id}-note` : undefined;
        return (
          <section key={g.id} className="ui-grouped-list__group" {...dataOf(g)}>
            <h3 ref={header === 'sticky' ? wireStickyHead : undefined}>
              {folds ? (
                <button
                  type="button"
                  className="ui-grouped-list__head"
                  aria-expanded={open}
                  aria-describedby={noteId}
                  onClick={() => toggle(g.id)}
                >
                  {g.title}
                  {countEl}
                </button>
              ) : (
                <span className="ui-grouped-list__head">
                  {g.title}
                  {countEl}
                </span>
              )}
            </h3>
            {g.note != null && (
              <p className="ui-grouped-list__note" id={noteId}>
                {g.note}
              </p>
            )}
            <div className="ui-grouped-list__rows" hidden={!open}>
              {isEmpty(g) && <p className="ui-grouped-list__empty">{g.empty}</p>}
              {g.rows.map(({ id, title, icon, meta, value, href, action, trailing, ...more }) => {
                // only the row's data-* go on it; any other key of a loosely typed row is left
                const data = dataOf(more);
                const at = id === current ? { 'aria-current': true } : {};
                const metaEl = meta !== undefined && (
                  <span className="ui-grouped-list__meta">{meta}</span>
                );
                const valueEl = hasIt(value) && (
                  <span className="ui-grouped-list__value ui-tabular">{value}</span>
                );
                const markEl = hasIt(trailing) && (
                  <span className="ui-grouped-list__trailing">{trailing}</span>
                );
                // with two lines the meta goes under the title, inside the text
                const text = (titleEl: ReactNode) =>
                  lines === 'two' ? (
                    <span className="ui-grouped-list__text">
                      {titleEl}
                      {metaEl}
                    </span>
                  ) : (
                    <>
                      {titleEl}
                      {metaEl}
                    </>
                  );
                if (row === 'plain')
                  return (
                    <div key={id} className="ui-grouped-list__row" {...data} {...at}>
                      {icon}
                      {text(
                        href !== undefined ? (
                          <a className="ui-grouped-list__title" href={href}>
                            {title}
                          </a>
                        ) : (
                          <span className="ui-grouped-list__title">{title}</span>
                        ),
                      )}
                      {valueEl}
                      {action != null && <span className="ui-grouped-list__action">{action}</span>}
                      {markEl}
                    </div>
                  );
                const inner = (
                  <>
                    {icon}
                    {text(<span className="ui-grouped-list__title">{title}</span>)}
                  </>
                );
                return href !== undefined ? (
                  <a
                    key={id}
                    className="ui-grouped-list__row"
                    href={href}
                    {...data}
                    {...at}
                    onClick={() => pick(id)}
                  >
                    {inner}
                    {valueEl}
                    {markEl}
                  </a>
                ) : (
                  <button
                    key={id}
                    type="button"
                    className="ui-grouped-list__row"
                    {...data}
                    {...at}
                    onClick={() => pick(id)}
                  >
                    {inner}
                    {valueEl}
                    {markEl}
                  </button>
                );
              })}
              {g.more != null && <div className="ui-grouped-list__more">{g.more}</div>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
