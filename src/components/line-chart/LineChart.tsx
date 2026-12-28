import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { lineFigure, moveMark, type MonthFigure } from '../../lib/ui/figures';
import { cx, dataProps } from '../../lib/ui/react';
import { Tooltip } from '../tooltip/Tooltip';

/** 선 그래프 (Line chart): how one amount went from month to month. The last month that has a figure is the current one: its
    dot is larger and its amount stands beside it, in short (922만). Each month says its amount in full on hover, on
    focus and on a tap; the arrow keys go from month to month. It fills the width it stands in, on any panel.
    Registry: `line-chart` in src/lib/ui/topics/indicators.ts. */
export interface LineChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What the line is, for a screen reader (달마다 남은 돈). */
  label: string;
  /** The months in order, usually twelve: `month` is `YYYY-MM`, `value` null where there is none. */
  points: MonthFigure[];
  /** After the amount in full (원, ㎡). */
  unit?: string;
  /** How high it is: `m` in a panel among others, `l` for the one large thing of a screen. */
  size?: 'm' | 'l';
}

const at = (y: number, x?: number) =>
  ({ '--_y': y, ...(x === undefined ? {} : { '--_x': x }) }) as CSSProperties;

export function LineChart({
  label,
  points,
  unit = '',
  size = 'm',
  className,
  style,
  onKeyDown,
  ...rest
}: LineChartProps) {
  const { lines, path, marks, end } = lineFigure(points, unit);
  return (
    <div
      className={cx('ui-line-chart', className)}
      {...dataProps({ size })}
      style={{ '--_n': points.length, ...style } as CSSProperties}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <div className="ui-line-chart__axis" aria-hidden="true">
        {lines.map((l) => (
          <span key={l.y} style={at(l.y)}>
            {l.words}
          </span>
        ))}
      </div>
      <div className="ui-line-chart__plot">
        {lines.map((l) => (
          <i key={l.y} className="ui-line-chart__rule" style={at(l.y)} />
        ))}
        <svg
          className="ui-line-chart__line"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={path} />
        </svg>
        <ul aria-label={label}>
          {marks.map(
            (m) =>
              m.y !== null && (
                <li key={m.key}>
                  <span
                    className="ui-line-chart__dot ui-tooltip-anchor"
                    {...dataProps({ now: m.now ? 'true' : undefined })}
                    role="img"
                    aria-label={m.words}
                    tabIndex={m.now ? 0 : -1}
                    style={at(m.y, m.x)}
                  >
                    <Tooltip side={m.side}>{m.words}</Tooltip>
                  </span>
                </li>
              ),
          )}
        </ul>
        {end && end.x < 100 && (
          <b className="ui-line-chart__end" aria-hidden="true" style={at(end.y, end.x)}>
            {end.words}
          </b>
        )}
      </div>
      {end && end.x === 100 && (
        <b className="ui-line-chart__end" aria-hidden="true" style={at(end.y)}>
          {end.words}
        </b>
      )}
      <div className="ui-line-chart__months" aria-hidden="true">
        {marks.map((m) => (
          <span
            key={m.key}
            {...dataProps({
              now: m.now ? 'true' : undefined,
              spare: m.spare ? 'true' : undefined,
            })}
            style={{ '--_x': m.x } as CSSProperties}
          >
            {m.name}
          </span>
        ))}
      </div>
    </div>
  );
}
