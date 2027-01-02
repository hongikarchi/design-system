import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { waterfallFigure, type WaterfallGiven } from '../../lib/ui/waterfall-figure';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 계단 막대 (Waterfall chart): what comes off a whole, and how much is left. The whole stands on zero, each step begins
    where the one before ended, and the rest stands on zero again. The rest is the sum of them: it is worked out here and
    cannot be given. A step that is not known is no zero: it has a dash and its reason, and the rest says that it is
    without it. Where its columns would be too narrow for their amounts and their names in two lines it
    turns into rows from top to bottom.
    The colours are theme values: `--color-flow-whole`, `-in`, `-out`, `-left`, and `-short` for a rest under zero.
    Each column says its amount in full on hover, on focus and on a tap; the arrow keys go from one to the next.
    Registry: `waterfall-chart` in src/lib/ui/topics/charts.ts. */
export interface WaterfallChartProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>, WaterfallGiven {
  /** What it shows, for a screen reader (12월에 번 돈에서 빠진 것). */
  label: string;
  /** `auto`: columns where there is room for their words, otherwise rows from top to bottom. `vertical`: rows also in a
      wide place, for many steps or long names. */
  orientation?: 'auto' | 'vertical';
  /** `s`: lower, for a place where much stands under another: rows of 2rem, and columns of two thirds of the height. */
  size?: 'm' | 's';
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** `table`: the same figures as a table, every one of them in full. A page puts a SegmentedControl (차트, 표) in the
      panel's head and gives its value here. */
  view?: 'chart' | 'table';
}

const on = (set: boolean) => (set ? 'true' : undefined);

export function WaterfallChart({
  label,
  whole,
  steps,
  rest,
  unit,
  min,
  max,
  orientation,
  size,
  height,
  view = 'chart',
  className,
  onKeyDown,
  ...others
}: WaterfallChartProps) {
  const root = useOneStop();
  const { zero, hangs, columns, table, vars } = waterfallFigure({
    whole,
    steps,
    rest,
    unit,
    min,
    max,
  });
  const fill = height === 'fill' ? height : undefined;
  if (view === 'table')
    return (
      <div
        className={cx('ui-waterfall-chart', className)}
        {...dataProps({ height: fill, view })}
        onKeyDown={onKeyDown}
        {...others}
      >
        <FigureTable label={label} {...table} />
      </div>
    );
  return (
    <div
      ref={root}
      className={cx('ui-waterfall-chart', className)}
      {...dataProps({
        size: size === 's' ? size : undefined,
        height: fill,
        orientation: orientation === 'vertical' ? orientation : undefined,
      })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...others}
    >
      <div
        className="ui-waterfall-chart__fit"
        style={{ '--_n': columns.length, '--_zero': zero, ...vars } as CSSProperties}
      >
        <ul
          className="ui-waterfall-chart__columns"
          aria-label={label}
          {...dataProps({ hangs: on(hangs) })}
        >
          {columns.map((c, i) => (
            <li
              key={i}
              className="ui-waterfall-chart__column"
              {...dataProps({
                kind: c.kind,
                falls: on(c.falls),
                empty: on(c.empty),
                under: on(c.under),
              })}
              style={{ '--_top': c.top, '--_run': c.run } as CSSProperties}
            >
              <span
                className="ui-waterfall-chart__mark ui-tooltip-anchor"
                role="img"
                aria-label={c.said}
                tabIndex={i ? -1 : 0}
              >
                {c.from !== undefined && (
                  <i
                    className="ui-waterfall-chart__link"
                    style={{ '--_y': c.from } as CSSProperties}
                  />
                )}
                {c.to !== undefined && (
                  <i
                    className="ui-waterfall-chart__link"
                    data-out="true"
                    style={{ '--_y': c.to } as CSSProperties}
                  />
                )}
                {!c.empty && <i className="ui-waterfall-chart__bar" />}
                <Tooltip>{c.said}</Tooltip>
              </span>
              <b className="ui-waterfall-chart__amount" aria-hidden="true">
                {c.words}
              </b>
              <span className="ui-waterfall-chart__name" aria-hidden="true">
                {c.name}
                {c.note && <small>{c.note}</small>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
