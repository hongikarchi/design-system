import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import {
  fullAmount,
  KINDS,
  moveMark,
  rankFigure,
  unknownWords,
  type Unknown,
} from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps, type Category } from '../../lib/ui/react';
import { Tooltip } from '../tooltip/Tooltip';

export { sharedScale } from '../../lib/ui/figures';

/** One row: a thing and its amount; `null` where it is not known, with what is `known` of it and the `reason`. */
export interface RankRow extends Unknown {
  /** Kept across renders; the index when left out. */
  id?: string;
  label: string;
  value: number | null;
  /** What it has so far, of a time that still runs: a pale bar with a dashed edge, and 진행 중 beside the name. */
  unfinished?: boolean;
  /** The amount of the last period: an upright mark at its place. */
  before?: number;
  /** The category it is, by its number: its bar takes the hue. */
  category?: Category;
}

/** 순위 막대 (Rank bars): things by size, a row each: the name, a bar, the amount. The longest of all bars and marks fills
    the width; an amount below zero runs to the left of a line at zero. Lists side by side are compared on one scale:
    `const scale = sharedScale(a, b)`, then `<RankBars rows={a} {...scale} />`. The rows are drawn in the order given: give them by size, the rest (기타) last. What the marks are is
    said once, by a `RankBarsLegend` in the head of the panel; each says its amount on hover, on focus and on a tap.
    Registry: `rank-bars` in src/lib/ui/topics/indicators.ts. */
export interface RankBarsProps extends Omit<HTMLAttributes<HTMLUListElement>, 'children'> {
  rows: RankRow[];
  /** After the amount (원, ㎡). */
  unit?: string;
  /** The category all rows belong to; a row's own wins. Without one the bars take the hue of the chart scale. */
  category?: Category;
  /** What `before` is, as the legend says it (지난달). */
  beforeLabel?: string;
  /** The scale it shares with others; left out, its own amounts and zero. */
  min?: number;
  max?: number;
  /** `fill` takes the height of the place it stands in, a row an even part of it, down to what can be read. */
  height?: 'own' | 'fill';
}

export function RankBars({
  rows,
  unit = '',
  category,
  beforeLabel = '지난달',
  min,
  max,
  height,
  className,
  style,
  onKeyDown,
  ...rest
}: RankBarsProps) {
  const root = useOneStop<HTMLUListElement>();
  const { zero, runs: places } = rankFigure(rows, { min, max });
  const first = rows.findIndex((r) => r.before !== undefined);
  return (
    <ul
      ref={root}
      className={cx('ui-rank-bars', className)}
      {...dataProps({
        category: category == null ? undefined : String(category),
        height: height === 'fill' ? height : undefined,
        below: zero > 0 ? 'true' : undefined,
      })}
      style={zero > 0 ? ({ '--_zero': zero, ...style } as CSSProperties) : style}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      {rows.map((r, i) => {
        const { from, width, before } = places[i]!;
        const runs = r.unfinished && r.value !== null;
        const words =
          r.before === undefined ? '' : `${r.label} ${beforeLabel} ${fullAmount(r.before, unit)}`;
        return (
          <li
            key={r.id ?? String(i)}
            className="ui-rank-bars__row"
            {...dataProps({ category: r.category == null ? undefined : String(r.category) })}
          >
            <span className="ui-rank-bars__name" title={r.label}>
              {r.label}
              {runs && (
                <>
                  {' '}
                  <small>{KINDS.unfinished}</small>
                </>
              )}
            </span>
            {(r.value !== null || before !== undefined) && (
              <span className="ui-rank-bars__track">
                {width > 0 && (
                  <i
                    className="ui-rank-bars__bar"
                    {...dataProps({ unfinished: runs ? 'true' : undefined })}
                    style={
                      { '--_run': width, ...(from > 0 ? { '--_from': from } : {}) } as CSSProperties
                    }
                  />
                )}
                {before !== undefined && (
                  <span
                    className="ui-rank-bars__before ui-tooltip-anchor"
                    role="img"
                    aria-label={words}
                    tabIndex={i === first ? 0 : -1}
                    style={{ '--_x': before } as CSSProperties}
                  >
                    <Tooltip>{words}</Tooltip>
                  </span>
                )}
              </span>
            )}
            <b
              className="ui-rank-bars__amount"
              {...dataProps({ unknown: r.value === null ? 'true' : undefined })}
            >
              {r.value === null ? unknownWords(r) : fullAmount(r.value, unit)}
            </b>
          </li>
        );
      })}
    </ul>
  );
}

/** What the marks of RankBars are, once in the head of their panel (a Box's `action`): the mark and its words. */
export function RankBarsLegend({ className, children, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cx('ui-rank-bars__legend', className)} {...rest}>
      <i aria-hidden="true" />
      {children ?? '지난달'}
    </span>
  );
}
