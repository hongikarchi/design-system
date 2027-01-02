import { Children, isValidElement, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 큰 숫자 칸 (Stat tile): one figure of a screen, large, with its name, its unit, its change and when it was counted.
    Registry: `stat-tile` in src/lib/ui/topics/basics.ts. */
export interface StatTileProps extends HTMLAttributes<HTMLDivElement> {
  /** Which way the figure moved; drawn as an arrow, or a dash when flat. `none` shows no change, and so does a
      change without its amount (`deltaContent`). */
  delta?: 'up' | 'down' | 'flat' | 'none';
  /** Whether the change is good or bad; only then does it take a colour. */
  tone?: 'neutral' | 'ok' | 'danger';
  /** `l`: the one figure a screen is about (a version, a balance). */
  size?: 'm' | 's' | 'l';
  /** `empty`: nothing counted yet; the figure is a dash, and the unit and the change are left out. */
  state?: 'default' | 'empty';
  /** `none`: no box of its own (no edge, ground or corners), for a tile inside a box that is already drawn, such as
      the strip of a StatRow. `flush`: no margin either, for a figure in a Box that has a margin of its own. */
  frame?: 'box' | 'none' | 'flush';
  /** The figure's name. */
  label?: ReactNode;
  /** A line icon beside the first line of the name. The name says what the figure is, so the icon is hidden from screen
      readers (`uiIcon` does that). */
  icon?: ReactNode;
  /** The unit after the figure (건, 장, %). */
  unit?: ReactNode;
  /** The amount of the change (`+12`), set in tabular figures after the arrow; without it no change is shown. */
  deltaContent?: ReactNode;
  /** What the change is measured against (지난주보다). */
  since?: ReactNode;
  /** When the figure was counted. */
  time?: ReactNode;
  /** The words in place of `time` while nothing is counted. */
  emptyLabel?: ReactNode;
  /** A small picture of how the figure moved, at the tile's foot: a `MiniChart`, or a `SeatSquares` of size `s`.
      With `height="fill"` a MiniChart has the height that is left, out to the tile's edges. */
  chart?: ReactNode;
  /** The figure, given as text: in the strip of a StatRow a number wider than its tile goes on after a comma. One with
      a space in it breaks only there, and an element is left as it is, so a long one may run over its tile. */
  children?: ReactNode;
}

/** The sign of each change, as the registry's stat tile draws it. */
const signs: Record<string, string> = { up: 'arrow-up', down: 'arrow-down', flat: 'minus' };

/** One number, with a place to break after each comma (`<wbr>`; only a strip uses it, basics.css). */
const inGroups = (figure: ReactNode) => {
  const parts = Children.toArray(figure);
  const text = parts.join('');
  if (parts.some(isValidElement) || /[\s–]/.test(text)) return figure;
  return text.split(',').flatMap((group, i) => (i ? [',', <wbr key={i} />, group] : [group]));
};

export function StatTile({
  delta = 'up',
  tone = 'neutral',
  size = 'm',
  state = 'default',
  frame = 'box',
  label,
  icon,
  unit,
  deltaContent,
  since,
  time,
  emptyLabel = '아직 센 값 없음',
  chart,
  children,
  className,
  ...rest
}: StatTileProps) {
  const empty = state === 'empty';
  const sign = signs[delta];
  return (
    <div
      className={cx('ui-stat-tile', className)}
      {...dataProps({
        delta,
        tone,
        size,
        state,
        frame,
        icon: icon ? 'true' : undefined,
        chart: chart ? 'true' : undefined,
      })}
      {...rest}
    >
      <span className="ui-stat-tile__label">
        {icon}
        {label}
      </span>
      <span className="ui-stat-tile__value">
        <b className="ui-stat-tile__figure">{empty ? '–' : inGroups(children)}</b>
        {!empty && unit != null && <span className="ui-stat-tile__unit">{unit}</span>}
      </span>
      {!empty && sign && deltaContent != null && (
        <span className="ui-stat-tile__delta">
          {uiIcon(sign)}
          <b className="ui-tabular">{deltaContent}</b>
          {since != null && (
            <>
              {' '}
              <span className="ui-stat-tile__since">{since}</span>
            </>
          )}
        </span>
      )}
      {(empty || time != null) && (
        <span className="ui-stat-tile__time">{empty ? emptyLabel : time}</span>
      )}
      {chart && <div className="ui-stat-tile__chart">{chart}</div>}
    </div>
  );
}
