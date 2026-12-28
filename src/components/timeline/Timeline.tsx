import { useState, type OlHTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps } from '../../lib/ui/react';

/** One thing that happened. */
export interface TimelineEntry {
  /** Kept across renders, and what a pressed entry is called by; the index when left out. */
  id?: string;
  /** When: a date or a time, quiet in tabular figures. */
  time: ReactNode;
  /** What happened. */
  content: ReactNode;
  /** What kind of thing it was: an `Icon`, in a small round node on the line. An entry without one keeps its dot. */
  icon?: ReactNode;
  /** Who did it, as a short mark (an initial) in a round chip after the content; shown on the vertical line only. */
  who?: ReactNode;
  /** What is opened under the entry, in the text's column; the line runs on beside it. On the vertical line only. */
  detail?: ReactNode;
}

/** 타임라인 (Timeline): what happened, on one line in time, the latest dot filled. Registry: `timeline` in
    src/lib/ui/topics/list-views.ts. */
export interface TimelineProps extends Omit<OlHTMLAttributes<HTMLOListElement>, 'children'> {
  /** Vertical lists the newest first, downwards; horizontal reads from the oldest at the left to the newest. */
  orientation?: 'vertical' | 'horizontal';
  /** `button`: each entry is pressed, by a finger, a pointer or a key, and one of them is the current one. */
  row?: 'plain' | 'button';
  /** Whether entries have icons, written as data-has-icon, for pictures (no rule reads it). It is worked out from the
      entries' `icon`; a value given here only changes the attribute. */
  hasIcon?: 'false' | 'true';
  /** The entries, newest first; the first is marked as the latest. */
  items: TimelineEntry[];
  /** `false` where no entry is the latest, as in a day's schedule: no dot is filled. */
  latest?: boolean;
  /** With `row="button"`: the current entry's id, written as aria-current="true". Given, the selection is controlled;
      left out, the timeline keeps its own, starting at `defaultSelected`. */
  selected?: string;
  defaultSelected?: string;
  /** Called with the id of the entry pressed. */
  onSelectedChange?: (id: string) => void;
}

export function Timeline({
  orientation = 'vertical',
  row = 'plain',
  hasIcon,
  items,
  latest = true,
  selected,
  defaultSelected,
  onSelectedChange,
  className,
  ...rest
}: TimelineProps) {
  const [own, setOwn] = useState(defaultSelected);
  const current = selected ?? own;
  const pick = (id: string) => {
    if (selected === undefined) setOwn(id);
    onSelectedChange?.(id);
  };
  const across = orientation === 'horizontal';
  const list = items.map((e, i) => ({ e, key: e.id ?? String(i), newest: i === 0 }));
  if (across) list.reverse();
  return (
    <ol
      className={cx('ui-timeline', className)}
      {...dataProps({
        orientation,
        row,
        'has-icon': hasIcon ?? String(items.some((e) => e.icon != null)),
      })}
      {...rest}
    >
      {list.map(({ e, key, newest }) => {
        const time = <span className="ui-timeline__time">{e.time}</span>;
        const dot = <i className="ui-timeline__dot">{e.icon}</i>;
        const inner = across ? (
          <>
            {dot}
            {time}
            <span className="ui-timeline__text">{e.content}</span>
          </>
        ) : (
          <>
            {time}
            {dot}
            <span className="ui-timeline__text">
              {e.content}
              {e.who != null && <span className="ui-timeline__who">{e.who}</span>}
            </span>
          </>
        );
        return (
          <li key={key} {...(latest && newest ? { 'data-latest': '' } : {})}>
            {row === 'button' ? (
              <button
                type="button"
                className="ui-timeline__row"
                {...(key === current ? { 'aria-current': true } : {})}
                onClick={() => pick(key)}
              >
                {inner}
              </button>
            ) : (
              inner
            )}
            {!across && e.detail != null && <div className="ui-timeline__detail">{e.detail}</div>}
          </li>
        );
      })}
    </ol>
  );
}
