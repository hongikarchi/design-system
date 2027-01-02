import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { rowFigure, rowTable, type RowsGiven } from '../../lib/ui/row-figure';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

export { sharedScale } from '../../lib/ui/figures';

/** 눈금 위의 점 (Dot rows): where do three to eight things stand on one scale, and on which side of a goal or an average? A
    row each, with a dot on the scale and the amount at its end. The scale begins at zero; `min` and `max` are for one
    with ends of its own (1점 to 5점) or one shared with other charts, and widen where an amount lies outside them.
    Registry: `dot-rows` in src/lib/ui/topics/charts.ts. */
export interface DotRowsProps
  extends RowsGiven, Omit<HTMLAttributes<HTMLDivElement>, 'children' | keyof RowsGiven> {
  /** What the amounts are, for a screen reader (수업마다 준 점수). */
  label: string;
  /** `s`: low rows, each in one line however narrow it is, and no numbers under the scale, for a small card. */
  size?: 'm' | 's';
  /** A thin line from each name to its dot, for short rows far from their dots. */
  lead?: boolean;
  /** The numbers of the scale with `size="s"` too; where it is narrow, the first and the last. */
  axis?: boolean;
  /** `fill` takes the height of the place it stands in, a row an even part of it. */
  height?: 'own' | 'fill';
  /** `table`: the same amounts as a table, the goal and the average at its foot. */
  view?: 'chart' | 'table';
}

const at = (x: number) => ({ '--_x': x }) as CSSProperties;

export function DotRows({
  label,
  things,
  unit,
  target,
  average,
  min,
  max,
  size,
  lead,
  axis,
  height,
  view = 'chart',
  className,
  onKeyDown,
  ...rest
}: DotRowsProps) {
  const root = useOneStop();
  const given = { things, unit, target, average, min, max };
  const table = view === 'table';
  const { lines, marks, rows } = rowFigure(given);
  return (
    <div
      ref={root}
      className={cx('ui-dot-rows', className)}
      {...dataProps({
        size: size === 's' ? size : undefined,
        lead: lead && !table ? 'true' : undefined,
        axis: axis && size === 's' && !table ? 'true' : undefined,
        height: height === 'fill' ? height : undefined,
        view: table ? view : undefined,
      })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      {table ? (
        <FigureTable label={label} {...rowTable(given)} />
      ) : (
        <>
          {marks.length > 0 && (
            <ul className="ui-dot-rows__keys">
              {marks.map((m) => (
                <li key={m.kind}>
                  <i data-line={m.kind} />
                  {m.words}
                </li>
              ))}
            </ul>
          )}
          <div className="ui-dot-rows__body">
            <ul className="ui-dot-rows__rows" aria-label={label}>
              {rows.map((r, i) => (
                <li
                  key={i}
                  {...dataProps({
                    mark: r.mark ? 'true' : undefined,
                    faded: r.faded ? 'true' : undefined,
                  })}
                >
                  <span className="ui-dot-rows__name" aria-hidden="true">
                    {r.name}
                  </span>
                  <span className="ui-dot-rows__track">
                    {lines.map((l) => (
                      <i
                        key={l.x}
                        {...dataProps({ zero: l.zero ? 'true' : undefined })}
                        style={at(l.x)}
                      />
                    ))}
                    {marks.map((m) => (
                      <i key={m.kind} data-line={m.kind} style={at(m.x)} />
                    ))}
                    {lead && r.at !== undefined && (
                      <i className="ui-dot-rows__lead" style={at(r.at)} />
                    )}
                    <span
                      className="ui-dot-rows__dot ui-tooltip-anchor"
                      {...dataProps({
                        category: r.category,
                        least: r.atLeast ? 'true' : undefined,
                        unknown: r.at === undefined ? 'true' : undefined,
                      })}
                      style={r.at === undefined ? undefined : at(r.at)}
                      role="img"
                      aria-label={r.said.join(', ')}
                      tabIndex={r.stop ? 0 : -1}
                    >
                      {r.at === undefined && r.amount}
                      <Tooltip side={r.side}>{r.said.join('\n')}</Tooltip>
                    </span>
                  </span>
                  {r.at !== undefined && (
                    <b className="ui-dot-rows__amount" aria-hidden="true">
                      {r.amount}
                    </b>
                  )}
                </li>
              ))}
            </ul>
            <div className="ui-dot-rows__scale" aria-hidden="true">
              {lines.map((l) => (
                <span key={l.x} style={at(l.x)}>
                  {l.words}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
