import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { swingFigure, type SwingGiven } from '../../lib/ui/swing-figure';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 양쪽 막대 (Swing bars): which one thing changes the result the most. A row for each thing that could be changed: from a
    line in the middle a bar to the right for what the result gains when it is done, and one to the left for what it loses
    when it goes the other way; a row that goes one way only has one bar. The rows are sorted here, the longest bar first. The side says what is done, the sign and
    the colour whether the result gains or loses by it. Where no row has an `opposite` there is one side only.
    Each bar says its amount in full on hover, on focus and on a tap; the arrow keys go from one to the next.
    Registry: `swing-bars` in src/lib/ui/topics/charts.ts. */
export interface SwingBarsProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>, SwingGiven {
  /** What it shows, for a screen reader (한 달에 남는 돈을 바꾸는 것). */
  label: string;
  /** In a place too narrow for its names beside the bars (30rem): `stack`, each name over its bars, or `line`, one line for
      each row, down to 18rem, or 12rem with one side only. */
  narrow?: 'stack' | 'line';
  /** `fill` takes the height of the place it stands in, a row an even part of it and its bars thicker with it,
      down to what can be read. */
  height?: 'own' | 'fill';
  /** `table`: the same figures as a table, every one of them in full. A page puts a SegmentedControl (차트, 표) in the
      panel's head and gives its value here. */
  view?: 'chart' | 'table';
}

export function SwingBars({
  label,
  rows,
  sides,
  unit,
  max,
  digits,
  narrow,
  height,
  view = 'chart',
  className,
  onKeyDown,
  ...others
}: SwingBarsProps) {
  const root = useOneStop();
  const figure = swingFigure({ rows, sides, unit, max, digits });
  const fill = height === 'fill' ? height : undefined;
  if (view === 'table')
    return (
      <div
        className={cx('ui-swing-bars', className)}
        {...dataProps({ height: fill, view })}
        onKeyDown={onKeyDown}
        {...others}
      >
        <FigureTable label={label} {...figure.table} />
      </div>
    );
  const [left, right] = figure.sides;
  return (
    <div
      ref={root}
      className={cx('ui-swing-bars', className)}
      {...dataProps({ height: fill, narrow: narrow === 'line' ? narrow : undefined })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...others}
    >
      <div
        className="ui-swing-bars__plot"
        {...dataProps({ sides: figure.both ? undefined : 'one' })}
        style={{ '--_room': figure.room } as CSSProperties}
      >
        <div className="ui-swing-bars__head" aria-hidden="true">
          {figure.both && (
            <span className="ui-swing-bars__side" data-side="left">
              {left}
            </span>
          )}
          <span className="ui-swing-bars__side" data-side="right">
            {right}
          </span>
        </div>
        <ul className="ui-swing-bars__rows" aria-label={label}>
          {figure.rows.map((r, i) => (
            <li key={i} className="ui-swing-bars__row">
              <span className="ui-swing-bars__name">
                {r.name}
                {r.note && <small>{r.note}</small>}
              </span>
              {[r.left, r.right].map(
                (s, k) =>
                  s && (
                    <span
                      key={s.side}
                      className="ui-swing-bars__mark ui-tooltip-anchor"
                      data-side={s.side}
                      {...dataProps({ way: s.way })}
                      role="img"
                      aria-label={s.said.replace('\n', ', ')}
                      tabIndex={i === 0 && (k === 0 || !r.left) ? 0 : -1}
                      style={{ '--_run': s.run } as CSSProperties}
                    >
                      {s.way && <i className="ui-swing-bars__bar" />}
                      <b className="ui-swing-bars__amount">{s.words}</b>
                      <Tooltip>{s.said}</Tooltip>
                    </span>
                  ),
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
