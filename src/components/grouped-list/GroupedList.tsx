import { useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps } from '../../lib/ui/react';

/** One row: its key, its title and what stands at its right (a time, a date). */
export interface GroupedListRow {
  id: string;
  title: ReactNode;
  meta?: ReactNode;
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
  /** The groups, in order. */
  groups: GroupedListGroup[];
  /** The current row's id, written as aria-current="true". Given, the selection is controlled; left out, the list
      keeps its own, starting at `defaultSelected`. */
  selected?: string;
  defaultSelected?: string;
  /** Called with the id of the row pressed. */
  onSelectedChange?: (id: string) => void;
}

export function GroupedList({
  header = 'sticky',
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
      {...dataProps({ header })}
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
              {g.rows.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="ui-grouped-list__row"
                  {...(r.id === current ? { 'aria-current': true } : {})}
                  onClick={() => pick(r.id)}
                >
                  <span>{r.title}</span>
                  {r.meta !== undefined && <span>{r.meta}</span>}
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
