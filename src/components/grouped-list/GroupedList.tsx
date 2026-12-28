import { useId, useState, type DragEvent, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { filesOnRows } from '../../lib/ui/dropped-files';
import { uiCountWords, cx, dataProps, uiIcon } from '../../lib/ui/react';
import { wireStickyHead } from '../../lib/ui/sticky-head';

/** One row: its key, its title and its meta (a time, a date, quiet in tabular figures; with `lines="two"` under the title). */
export interface GroupedListRow {
  id: string;
  title: ReactNode;
  /** What the row leads with: an icon, or a face (an Avatar of size `s`, as large as the round check). */
  icon?: ReactNode;
  /** A round check before the row, a button of its own beside the row's: for a thing that is finished from the list.
      `label` is its name for a screen reader (1층 평면도 완료), the same whether it is done or not; `done` fills it with a
      tick; while `waiting` its ring turns and it is not pressed. It changes nothing itself: a press calls the list's
      `onCheck`. */
  check?: { label: string; done?: boolean; waiting?: boolean };
  /** A date at the row's right edge, quiet, on the title's line. */
  date?: ReactNode;
  /** What the row holds when it is open: anything, drawn under the row as one sheet with it, between the other rows. The
      row is open while this is given; `null` says that it opens and is closed now, and a row without it does not open.
      Keep one row open at a time. */
  card?: ReactNode;
  meta?: ReactNode;
  /** The value at the row's end, after the title and its meta (an amount, a size): right-aligned in tabular figures
      (ui-tabular), so the values of stacked rows line up. Kept out of the meta, which is for a time or a note. An empty
      string is no value. */
  value?: ReactNode;
  /** Where the row goes. In a `button` list the row is then a link (<a>) and not a button; in a `plain` list the
      title is the link. */
  href?: string;
  /** With `href`: it opens in a new window. The row ends with an arrow and is read with 새 창에서 열림. The list stays as
      it is, so the row does not become the current one and `onSelectedChange` is not called. */
  newWindow?: boolean;
  /** In a `button` list: a row that is only read, among those that are pressed. It has no ground under the pointer and
      is no stop for Tab. With `href` its title is the link, as in a `plain` list. */
  plain?: boolean;
  /** What is pressed at the row's end, a button part of size `s` (an icon-only or a text ghost `Button`, a `Kebab`, also
      as what opens a menu); name the row in its `aria-label`. In a `button` list it stands beside the row and not inside
      it, a press area and a stop for Tab of its own. One that is an icon alone may be on some rows only, one to a row:
      the others keep its room, so the values line up. A button of words is as wide as its words: with values, end every
      row with the same one. Where it comes and goes, as on the current row only, give the other rows `null` or `false`
      and not nothing: a pressed row then keeps the focus also when the first button of the list comes. */
  action?: ReactNode;
  /** Files can be dropped on the row: it says so while they are over it, and a drop calls the list's `onFiles`, without
      which it takes none. Offer the same by a press as well (in `action`): not every hand can drag, and a phone has
      nothing to drag from. */
  drop?: boolean;
  /** A mark that is not pressed, last in the row (a `Badge` dot for something new, an icon). Give it words for a screen
      reader: hidden ones (`ui-vh`) beside it, inside the same node. It may be on some rows only: the others keep its
      room (that of a dot or an icon), so the values line up. */
  trailing?: ReactNode;
  /** The row's own data attributes (`'data-id': 'a101'`), written on the row element. */
  [data: `data-${string}`]: string | number | boolean | undefined;
}

/** One group: its heading and its rows. `expanded: false` starts it closed; without a heading it stays open. */
export interface GroupedListGroup {
  id: string;
  /** The heading; it may hold a `Tag` after its words, drawn in the text face. Left out, the group is its rows alone,
      with no heading and no count: for a list that is one run of rows under the screen's own title. Name the list with
      `aria-label` then. */
  title?: ReactNode;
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

/** a sample property that is written only when the rows have it */
const only = (name: string, on: boolean) => (on ? { [name]: 'true' } : {});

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
  /** Whether a heading has the number of its rows at its end, or `beside` its title. `false` where the number already
      stands elsewhere (on a filter, a tab) or says nothing. */
  count?: 'true' | 'false' | 'beside';
  /** The heading level of the groups' titles, one below the heading the list stands under. */
  headingLevel?: 2 | 3 | 4;
  /** `one`: the meta beside the title. `two`: the meta under the title, in the text face, up to two lines, so a long
      meta is not cut at once and never narrows the title (the title itself stays one line, see `titleLines`). */
  lines?: 'one' | 'two';
  /** `two`: a title that is too long goes on in a second line and is cut only there, and on a phone every row is 3.5rem
      high, so a row with one line and a row with two stand alike. In a narrow row it keeps 6rem, and a meta beside it is
      cut for that: a long meta reads better under it (`lines="two"`). */
  titleLines?: 'one' | 'two';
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
  /** How high the rows are. `compact`: lower ones, for a list that is scanned; under a finger they are a finger high. */
  density?: 'regular' | 'compact';
  /** What the headings stand on. `quiet`: a quiet band where they stay in view, in the third grey. `page`: the page's
      own ground, in the second grey, so a heading that stays is no band. `recessed`: the list lies on the grey itself,
      and the current row is a small white sheet on it, its title heavier. The list is the screen's own there: its headings
      and second lines are in stronger ink, and on a phone the titles are larger. So it stands where nothing else is one: in an AppFrame with
      `ground="recessed"` and `sheet="none"`, or in the pane of a SplitView with `ground="recessed"` that is not its
      `sheet`. On a white sheet the current row would not be seen. */
  ground?: 'quiet' | 'page' | 'recessed';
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
  /** Called when a row's `check` is pressed, with the row's id and what is asked for: `true` to finish it, `false` to
      take that back. The caller does it and gives the new `done` (and `waiting` until then). Where the finished row then
      leaves the list, the caller moves the focus, to the check of the next row or to the list: the pressed check is gone
      with its row, and the focus would fall to the top of the page. */
  onCheck?: (id: string, done: boolean) => void;
  /** Called with the id of the row (`drop`) and the files that were dropped on it, folders left out. */
  onFiles?: (id: string, files: File[]) => void;
}

export function GroupedList({
  header = 'sticky',
  row = 'button',
  fold = 'true',
  count = 'true',
  headingLevel = 3,
  lines = 'one',
  titleLines = 'one',
  density = 'regular',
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
  onCheck,
  onFiles,
  onDragOver,
  onDragLeave,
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
  const some = (has: (r: GroupedListRow) => unknown) => groups.some((g) => g.rows.some(has));
  // a row that is pressed is wrapped as soon as one of them has a button beside it, or may get one: it is the same element
  // with and without, so the focus stays
  const beside = row !== 'plain' && some((r) => r.action !== undefined);
  const takesFiles = (r: GroupedListRow) => r.drop && onFiles;
  const Heading = `h${headingLevel}` as const;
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
      {...only(
        'data-has-check',
        some((r) => r.check),
      )}
      {...only(
        'data-has-date',
        some((r) => hasIt(r.date)),
      )}
      {...only(
        'data-has-card',
        some((r) => hasIt(r.card)),
      )}
      {...only('data-has-action', row !== 'plain' && some((r) => hasIt(r.action)))}
      {...only(
        'data-has-new-window',
        some((r) => r.newWindow),
      )}
      {...only('data-has-plain', row !== 'plain' && some((r) => r.plain))}
      {...only('data-has-drop', some(takesFiles))}
      {...only(
        'data-has-untitled',
        groups.some((g) => !hasIt(g.title)),
      )}
      {...(titleLines === 'two' && { 'data-title-lines': 'two' })}
      {...(density === 'compact' && { 'data-density': 'compact' })}
      tabIndex={scroll === 'own' ? 0 : undefined}
      role="region"
      onDragOver={(e: DragEvent<HTMLDivElement>) => {
        onDragOver?.(e);
        filesOnRows(e.nativeEvent, e.currentTarget);
      }}
      onDragLeave={(e: DragEvent<HTMLDivElement>) => {
        onDragLeave?.(e);
        filesOnRows(e.nativeEvent, e.currentTarget);
      }}
      {...rest}
    >
      {groups.map((g) => {
        const titled = hasIt(g.title);
        const folds = fold !== 'false' && titled;
        const open = !folds || !closed.has(g.id);
        // shown as digits, read with its unit: a heading is not read as a bare number
        const countEl = count !== 'false' && (
          <span className="ui-grouped-list__count">
            {uiCountWords(g.count ?? g.rows.length, countLabel)}
          </span>
        );
        const noteId = g.note != null ? `${base}-${g.id}-note` : undefined;
        return (
          <section key={g.id} className="ui-grouped-list__group" {...dataOf(g)}>
            {titled && (
              <Heading ref={header === 'sticky' ? wireStickyHead : undefined}>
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
              </Heading>
            )}
            {g.note != null && (
              <p className="ui-grouped-list__note" id={noteId}>
                {g.note}
              </p>
            )}
            <div className="ui-grouped-list__rows" hidden={!open}>
              {isEmpty(g) && <p className="ui-grouped-list__empty">{g.empty}</p>}
              {g.rows.map((r) => {
                const { id, title, icon, meta, value, href, trailing } = r;
                const { check, date, card, newWindow, drop, ...more } = r;
                // only the row's data-* go on it; any other key of a loosely typed row is left
                const data = dataOf(more);
                const still = row === 'plain' || r.plain;
                const away = href !== undefined && newWindow;
                const link = away ? { href, target: '_blank', rel: 'noopener' } : { href };
                const action = hasIt(r.action) && (
                  <span className="ui-grouped-list__action">{r.action}</span>
                );
                const at = id === current ? { 'aria-current': true } : {};
                const held = hasIt(card);
                const cardId = `${base}-${id}-card`;
                const opens =
                  card !== undefined
                    ? { 'aria-expanded': held, 'aria-controls': held ? cardId : undefined }
                    : {};
                const metaEl = meta !== undefined && (
                  <span className="ui-grouped-list__meta">{meta}</span>
                );
                const ends = (
                  <>
                    {hasIt(value) && (
                      <span className="ui-grouped-list__value ui-tabular">{value}</span>
                    )}
                    {hasIt(date) && <span className="ui-grouped-list__date">{date}</span>}
                    {row === 'plain' && action}
                    {(hasIt(trailing) || away) && (
                      <span className="ui-grouped-list__trailing">
                        {trailing}
                        {away && uiIcon('arrow-up-right')}
                      </span>
                    )}
                  </>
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
                const words = (
                  <>
                    {title}
                    {away && <span className="ui-vh"> 새 창에서 열림</span>}
                  </>
                );
                const titleEl = <span className="ui-grouped-list__title">{words}</span>;
                // as long as the row can open, too: it is the same element open and closed
                const wrapped = check || card !== undefined || beside;
                // files go to the row and to all that stands with it
                const takes = takesFiles(r) && {
                  'data-drop': 'true',
                  onDrop: (e: DragEvent<HTMLElement>) => {
                    const list = e.currentTarget.closest('.ui-grouped-list')!;
                    const got = filesOnRows(e.nativeEvent, list);
                    if (got) onFiles?.(id, got.files);
                  },
                };
                const root = wrapped ? {} : takes;
                const drawn = still ? (
                  <div key={id} className="ui-grouped-list__row" {...data} {...at} {...root}>
                    {icon}
                    {text(
                      href !== undefined ? (
                        <a className="ui-grouped-list__title" {...link}>
                          {words}
                        </a>
                      ) : (
                        titleEl
                      ),
                    )}
                    {ends}
                  </div>
                ) : href !== undefined ? (
                  <a
                    key={id}
                    className="ui-grouped-list__row"
                    {...link}
                    {...data}
                    {...at}
                    {...opens}
                    {...root}
                    onClick={away ? undefined : () => pick(id)}
                  >
                    {icon}
                    {text(titleEl)}
                    {ends}
                  </a>
                ) : (
                  <button
                    key={id}
                    type="button"
                    className="ui-grouped-list__row"
                    {...data}
                    {...at}
                    {...opens}
                    {...root}
                    onClick={() => pick(id)}
                  >
                    {icon}
                    {text(titleEl)}
                    {ends}
                  </button>
                );
                return wrapped ? (
                  <div key={id} className="ui-grouped-list__item" {...takes}>
                    {check && groupedListCheck(id, check, onCheck)}
                    {drawn}
                    {row !== 'plain' && action}
                    {held && (
                      <div className="ui-grouped-list__card" id={cardId}>
                        {card}
                      </div>
                    )}
                  </div>
                ) : (
                  drawn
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

/** @internal A row's check, apart from GroupedList so a test can press it without a DOM. */
export function groupedListCheck(
  id: string,
  { label, done = false, waiting = false }: NonNullable<GroupedListRow['check']>,
  onCheck?: GroupedListProps['onCheck'],
) {
  return (
    <button
      type="button"
      className="ui-grouped-list__check"
      aria-pressed={done}
      aria-label={label}
      aria-busy={waiting || undefined}
      aria-disabled={waiting || undefined}
      onClick={() => {
        if (!waiting) onCheck?.(id, !done);
      }}
    >
      {uiIcon('check')}
    </button>
  );
}
