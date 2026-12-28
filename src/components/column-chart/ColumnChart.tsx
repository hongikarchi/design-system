import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { columnFigure, moveMark, type MonthFigure } from '../../lib/ui/figures';
import { cx, dataProps } from '../../lib/ui/react';
import { Tooltip } from '../tooltip/Tooltip';

export { sharedScale } from '../../lib/ui/figures';

/** 달 기둥 (Column chart): one amount a month, a column each; only the current month, the last that has a figure, is filled
    with ink. A negative amount hangs from the line at zero. There is no value axis: the total stands over the chart in
    its panel. Charts side by side are compared by giving each the same `min` and `max`:
    `const scale = sharedScale(a, b, c)`, then `<ColumnChart points={a} {...scale} />`.
    Each month says its amount on hover, on focus and on a tap; the arrow keys go from month to month.
    Registry: `column-chart` in src/lib/ui/topics/indicators.ts. */
export interface ColumnChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What the columns are, for a screen reader (달마다 쓴 돈). */
  label: string;
  /** The months in order: `month` is `YYYY-MM`, `value` null where there is none. */
  points: MonthFigure[];
  /** After the amount in full (원, ㎡). */
  unit?: string;
  /** The scale it shares with others; left out, its own values and zero. */
  min?: number;
  max?: number;
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
}

export function ColumnChart({
  label,
  points,
  unit = '',
  min,
  max,
  height,
  className,
  style,
  onKeyDown,
  ...rest
}: ColumnChartProps) {
  const { zero, marks } = columnFigure(points, { min, max }, unit);
  return (
    <div
      className={cx('ui-column-chart', className)}
      {...dataProps({ height: height === 'fill' ? height : undefined })}
      style={{ '--_n': points.length, '--_zero': zero, ...style } as CSSProperties}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <ul className="ui-column-chart__plot" aria-label={label}>
        {marks.map((m) => (
          <li key={m.key}>
            <span
              className="ui-column-chart__column ui-tooltip-anchor"
              {...dataProps({
                now: m.now ? 'true' : undefined,
                below: m.below ? 'true' : undefined,
                empty: m.empty ? 'true' : undefined,
              })}
              role="img"
              aria-label={m.words}
              tabIndex={m.now ? 0 : -1}
              style={{ '--_top': m.top, '--_run': m.height } as CSSProperties}
            >
              <Tooltip side={m.side}>{m.words}</Tooltip>
            </span>
          </li>
        ))}
      </ul>
      <div className="ui-column-chart__months" aria-hidden="true">
        {marks.map((m) => (
          <span
            key={m.key}
            {...dataProps({
              now: m.now ? 'true' : undefined,
              whole: m.whole ? 'true' : undefined,
            })}
            style={{ '--_room': m.room } as CSSProperties}
          >
            {m.name}
            <i>월</i>
          </span>
        ))}
      </div>
    </div>
  );
}
