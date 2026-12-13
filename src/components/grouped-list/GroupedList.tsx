import { useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps } from '../../lib/ui/react';

/** One row: its key, its title and what stands at its right (a time, a date, the only text in mono). */
export interface GroupedListRow {
  id: string;
  title: ReactNode;
  meta?: ReactNode;
  /** Where the row goes. In a `button` list the row is then a link (<a>) and not a button; in a `plain` list the
      title is the link. */
  href?: string;
  /** In a `plain` list: what is pressed at the row's end, a button part (an icon-only ghost `Button`, a `Kebab`). */
  action?: ReactNode;
  /** The row's own data attributes (`'data-id': 'a101'`), written on the row element. */
  [data: `data-${string}`]: string | number | boolean | undefined;
}

/** One group: its heading and its rows. `expanded: false` starts it closed. */
export interface GroupedListGroup {
  id: string;
  title: ReactNode;
  rows: GroupedListRow[];
  expanded?: boolean;
}

/** 그룹 리스트 (Grouped list): a long list in groups (today, yesterday), each under a heading with its count that
    closes and opens it. Registry: `grouped-list` in src/lib/ui/topics/list-views.ts. The caller gives it a height to
    scroll in; with `header="sticky"` each heading stays on top while its rows scroll. The root is a scrolling region,
    reachable by Tab: name it with `aria-label`. */
export interface GroupedListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  header?: 'sticky' | 'plain';
  /** `button`: each row is pressed (a button, or a link with `href`). `plain`: a row is not pressed; what is pressed is
      its own `action` at the end (and its title, when it has `href`), so no button sits inside another. */
  row?: 'button' | 'plain';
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
  groups,
  selected,
  defaultSelected,
  onSelectedChange,
  className,
  ...rest
}: GroupedListProps) {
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
  return (
    <div
      className={cx('ui-grouped-list', className)}
      {...dataProps({ header, row })}
      tabIndex={0}
      role="region"
      {...rest}
    >
      {groups.map((g) => {
        const open = !closed.has(g.id);
        return (
          <section key={g.id} className="ui-grouped-list__group">
            <h3>
              <button
                type="button"
                className="ui-grouped-list__head"
                aria-expanded={open}
                onClick={() => toggle(g.id)}
              >
                {g.title}
                <span>{g.rows.length}</span>
              </button>
            </h3>
            <div className="ui-grouped-list__rows" hidden={!open}>
              {g.rows.map(({ id, title, meta, href, action, ...more }) => {
                // only the row's data-* go on it; any other key of a loosely typed row is left
                const data = Object.fromEntries(
                  Object.entries(more).filter(([k]) => k.startsWith('data-')),
                );
                const at = id === current ? { 'aria-current': true } : {};
                const metaEl = meta !== undefined && (
                  <span className="ui-grouped-list__meta">{meta}</span>
                );
                if (row === 'plain')
                  return (
                    <div key={id} className="ui-grouped-list__row" {...data} {...at}>
                      {href !== undefined ? (
                        <a className="ui-grouped-list__title" href={href}>
                          {title}
                        </a>
                      ) : (
                        <span className="ui-grouped-list__title">{title}</span>
                      )}
                      {metaEl}
                      {action != null && <span className="ui-grouped-list__action">{action}</span>}
                    </div>
                  );
                const inner = (
                  <>
                    <span className="ui-grouped-list__title">{title}</span>
                    {metaEl}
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
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
