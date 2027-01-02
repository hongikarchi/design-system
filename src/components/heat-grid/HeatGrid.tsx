import { useEffect, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { heatFigure, wireHeatGrid, type HeatGiven } from '../../lib/ui/heat-figure';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 색 칸 그래프 (Heat grid): when or where it is much and when little, over two things at once (weekday by hour); or, with
    `sides`, where a result turns from under zero to over it (price by sales), with a line drawn there. The amount stands
    in every cell. It is a table: a screen reader says row, column and amount, the arrow keys go through the cells in
    both directions, and a cell says its amount in full on hover, on focus and on a tap. With `href` a cell is a link. In a place too narrow for its
    columns it scrolls sideways under the names of its rows, or with `narrow="fit"` shows all of them at once. Registry: `heat-grid` in src/lib/ui/topics/charts.ts. */
export interface HeatGridProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>, HeatGiven {
  /** What it shows, for a screen reader (요일과 시각마다 온 손님). */
  label: string;
  /** Over the names of the rows: what they are (요일). */
  corner: string;
  /** In a place too narrow for its columns: `scroll` sideways, or `fit`, all of them at once, for up to about 12. Where
      the numbers do not fit, the cells show their colour alone, say their amount when they are pointed at, and the
      legend says so. */
  narrow?: 'scroll' | 'fit';
  /** `s`: lower rows and narrower cells, for a small card. */
  size?: 'm' | 's';
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** `table`: the same figures as a table, every one of them in full. A page puts a SegmentedControl (차트, 표) in the
      panel's head and gives its value here. */
  view?: 'chart' | 'table';
}

const deepOf = ({ deep }: { deep?: number }) =>
  deep === undefined ? undefined : ({ '--_deep': deep } as CSSProperties);

export function HeatGrid({
  label,
  columns,
  rows,
  corner,
  unit,
  sides,
  depths,
  amountsIn,
  mark,
  min,
  max,
  narrow,
  size,
  height,
  view = 'chart',
  className,
  ...rest
}: HeatGridProps) {
  const { heads, rows: drawn, legend, table } = heatFigure({ columns, rows, unit, sides, depths, amountsIn, mark, min, max }); // prettier-ignore
  const fill = height === 'fill' ? height : undefined;
  const fit = narrow === 'fit' ? narrow : undefined;
  const frame = useOneStop();
  const place = legend.mark && `${mark!.row} ${mark!.column}`;
  /* whether the words fit is asked again when they change */
  const words = fit && [heads.map((h) => h.name), drawn.map((r) => [r.name, r.cells.map((c) => c.words)])].join(); // prettier-ignore
  useEffect(() => (frame.current ? wireHeatGrid(frame.current) : undefined), [view, place, words]);
  if (view === 'table')
    return (
      <div
        className={cx('ui-heat-grid', className)}
        {...dataProps({ height: fill, view })}
        {...rest}
      >
        <FigureTable label={label} heads={[corner, ...columns]} rows={table} pin="first" />
      </div>
    );
  return (
    <div
      className={cx('ui-heat-grid', className)}
      {...dataProps({ height: fill, narrow: fit, size: size === 's' ? size : undefined })}
      {...rest}
    >
      <div ref={frame} className="ui-heat-grid__frame">
        <table
          className="ui-heat-grid__table"
          role="grid"
          aria-readonly="true"
          aria-label={label}
          style={{ '--_n': columns.length } as CSSProperties}
        >
          <thead>
            <tr>
              <th scope="col">
                <span className="ui-heat-grid__name">{corner}</span>
              </th>
              {heads.map((h) => (
                <th key={h.name} scope="col" {...dataProps({ now: h.now ? 'true' : undefined })}>
                  {h.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {drawn.map((r) => (
              <tr key={r.name}>
                <th scope="row" {...dataProps({ now: r.now ? 'true' : undefined })}>
                  <span className="ui-heat-grid__name">{r.name}</span>
                </th>
                {r.cells.map((c, i) => {
                  const stop = { 'aria-label': c.said, tabIndex: c.stop ? 0 : -1 };
                  const Cell = c.href === undefined ? 'span' : 'a';
                  return (
                    <td
                      key={columns[i]}
                      className="ui-tooltip-anchor"
                      {...dataProps({ now: c.now ? 'true' : undefined, turn: c.turn })}
                      {...(Cell === 'span' && stop)}
                    >
                      <Cell
                        className="ui-heat-grid__cell"
                        data-tone={c.tone}
                        {...dataProps({
                          unfinished: c.unfinished ? 'true' : undefined,
                          own: c.own ? 'true' : undefined,
                        })}
                        style={deepOf(c)}
                        {...(Cell === 'a' && { href: c.href, ...stop })}
                      >
                        {c.words}
                      </Cell>
                      <Tooltip aria-hidden="true">{c.tip}</Tooltip>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ui-heat-grid__legend" aria-hidden="true">
        <span>
          {legend.ends[0]}
          <span className="ui-heat-grid__ramp">
            {legend.steps.map((s) => (
              <i key={`${s.tone} ${s.deep}`} data-tone={s.tone} style={deepOf(s)}>
                {s.words}
              </i>
            ))}
          </span>
          {legend.ends[1]}
        </span>
        {legend.unit && <span>{legend.unit}</span>}
        {legend.mark && (
          <span>
            <i />
            {legend.mark}
          </span>
        )}
        {legend.unfinished && (
          <span>
            <i data-unfinished="true" />
            {legend.unfinished}
          </span>
        )}
        {fit &&
          legend.bare.map((h) => (
            <span key={h.words} className="ui-heat-grid__hint" {...dataProps({ on: h.on })}>
              {h.words}
            </span>
          ))}
      </div>
    </div>
  );
}
