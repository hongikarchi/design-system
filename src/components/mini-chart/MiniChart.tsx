import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { miniBars, miniLine, miniSquares, type MiniPoint } from '../../lib/ui/mini-figure';
import { cx, dataProps } from '../../lib/ui/react';
import { Tooltip } from '../tooltip/Tooltip';

/** 작은 그래프 (Mini chart): how one key figure has moved, at the foot of its `StatTile` (`chart`). It has no axis: the
    first and the last figure, with their times, are said on hover, on focus and on a tap, and to a screen reader.
    Registry: `mini-chart` in src/lib/ui/topics/charts.ts. */
export interface MiniChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** `line`: a level, with a dot at its last value. `bars`: an amount each time, under the line at zero when it is
      negative. `squares`: how many of how many, up to about 40. */
  form?: 'line' | 'bars' | 'squares';
  /** What it shows, for a screen reader (달마다 온 손님). */
  label: string;
  /** For a line and for bars, in order: `month` is `YYYY-MM`, or `YYYY-MM-DD` for a day or a week; `value` null where it
      is not known, never 0, with what is `known` of it (3명 미만). */
  points?: MiniPoint[];
  /** For squares: how many, null where it is not known, */
  value?: number | null;
  /** with what is known of it (3장 미만), */
  known?: string;
  /** of how many. */
  of?: number;
  /** After the amount (회, 원). */
  unit?: string;
}

export function MiniChart({
  form = 'line',
  label,
  points = [],
  value = null,
  known,
  of = 0,
  unit = '',
  className,
  ...rest
}: MiniChartProps) {
  const { picture, said } = draw();
  return (
    <div
      className={cx('ui-mini-chart ui-tooltip-anchor', className)}
      {...dataProps({ form })}
      role="img"
      aria-label={[label, ...said].join(', ')}
      tabIndex={0}
      {...rest}
    >
      {picture}
      <Tooltip side="bottom">{said.join('\n')}</Tooltip>
    </div>
  );

  function draw() {
    if (form === 'squares') {
      const { columns, squares, said } = miniSquares(value, of, unit, known);
      const picture = (
        <span
          className="ui-mini-chart__squares"
          {...dataProps({ unknown: value === null ? 'true' : undefined })}
          style={{ '--_n': columns } as CSSProperties}
        >
          {squares.map((on, i) => (
            <i key={i} {...dataProps({ on: on ? 'true' : undefined })} />
          ))}
        </span>
      );
      return { picture, said };
    }
    if (form === 'bars') {
      const { zero, bars, said } = miniBars(points, unit);
      const picture = (
        <span className="ui-mini-chart__bars" style={{ '--_zero': zero } as CSSProperties}>
          {bars.map((b) => (
            <i
              key={b.key}
              {...dataProps({
                now: b.now ? 'true' : undefined,
                below: b.below ? 'true' : undefined,
                unknown: b.unknown ? 'true' : undefined,
              })}
              style={{ '--_run': b.run } as CSSProperties}
            />
          ))}
        </span>
      );
      return { picture, said };
    }
    const { line, ground, dot, said } = miniLine(points, unit);
    const picture = (
      <span className="ui-mini-chart__plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="ui-mini-chart__ground" d={ground} />
          <path className="ui-mini-chart__line" d={line} />
        </svg>
        {dot && (
          <i
            className="ui-mini-chart__dot"
            style={{ '--_x': dot.x, '--_y': dot.y } as CSSProperties}
          />
        )}
      </span>
    );
    return { picture, said };
  }
}
