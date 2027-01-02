import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { miniBars, miniLine, miniSquares, type MiniPoint } from '../../lib/ui/mini-figure';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps, type PartCategory } from '../../lib/ui/react';
import { Tooltip } from '../tooltip/Tooltip';

/** 작은 그래프 (Mini chart): how one key figure has moved, at the foot of its `StatTile` (`chart`). It has no axis:
    each point says its time and its amount on hover, on focus and on a tap, and the arrow keys go through them. Where
    the points are too close to be pointed at, and for squares, the picture is one mark: it says the first and the last
    figure, or how many of how many.
    Registry: `mini-chart` in src/lib/ui/topics/charts.ts. */
export interface MiniChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** `line`: a level, with a dot at its last value. `bars`: an amount each time, under the line at zero when it is
      negative. `squares`: how many of how many, up to about 40. */
  form?: 'line' | 'bars' | 'squares';
  /** What it shows, for a screen reader (달마다 온 손님). */
  label: string;
  /** For a line and for bars, in order: `month` is `YYYY-MM`, or `YYYY-MM-DD` for a day or a week; `value` null where it
      is not known, never 0, with what is `known` of it (3명 미만). `words` are the page's own for a point, whole
      (3월 318명, 하루 쉼): said in place of its time and amount. */
  points?: MiniPoint[];
  /** For squares: how many, null where it is not known, */
  value?: number | null;
  /** with what is known of it (3장 미만), */
  known?: string;
  /** of how many. */
  of?: number;
  /** After the amount (회, 원). */
  unit?: string;
  /** For a line and for bars: `fill` takes the height of its place, and in a `StatTile` the height that is left, out to
      the tile's edges. `inset` takes that height too but stays within the tile's padding, so that bars are clear of its
      round corners. */
  height?: 'own' | 'fill' | 'inset';
  /** The category it belongs to, by its number: the line, the bars or the squares take its hue; the last value stays
      in ink. `rest`: the grey it has as the rest of a whole in the charts beside it. */
  category?: PartCategory;
  /** For bars with amounts under zero: the colours of gain and loss. */
  gainLoss?: boolean;
}

export function MiniChart({
  form = 'line',
  label,
  points = [],
  value = null,
  known,
  of = 0,
  unit = '',
  height,
  category,
  gainLoss,
  className,
  ...rest
}: MiniChartProps) {
  const list = useOneStop<HTMLUListElement>();
  const { picture, said, marks } = draw();
  const look = {
    form,
    height: height !== 'own' && form !== 'squares' ? height : undefined,
    category: category == null ? undefined : String(category),
    'gain-loss': gainLoss && form === 'bars' ? 'true' : undefined,
  };
  if (marks?.length)
    return (
      <div className={cx('ui-mini-chart', className)} {...dataProps(look)} {...rest}>
        {picture}
        <div className="ui-mini-chart__marks" style={{ '--_n': marks.length } as CSSProperties}>
          <span
            className="ui-mini-chart__whole ui-tooltip-anchor"
            role="img"
            aria-label={[label, ...said].join(', ')}
            tabIndex={0}
          >
            <Tooltip side="bottom">{said.join('\n')}</Tooltip>
          </span>
          <ul ref={list} className="ui-mini-chart__points" aria-label={label} onKeyDown={moveMark}>
            {marks.map((m) => (
              <li key={m.key}>
                <span
                  className="ui-mini-chart__mark ui-tooltip-anchor"
                  role="img"
                  aria-label={m.words}
                  tabIndex={m.stop ? 0 : -1}
                  style={m.at && ({ '--_x': m.at.x, '--_y': m.at.y } as CSSProperties)}
                >
                  <Tooltip side="bottom">{m.words}</Tooltip>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  return (
    <div
      className={cx('ui-mini-chart ui-tooltip-anchor', className)}
      {...dataProps(look)}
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
      const { zero, bars, marks, said } = miniBars(points, unit);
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
      return { picture, said, marks };
    }
    const { line, ground, dot, marks, said } = miniLine(points, unit);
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
    return { picture, said, marks };
  }
}
