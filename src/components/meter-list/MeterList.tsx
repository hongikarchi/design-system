import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { cx, dataProps } from '../../lib/ui/react';
import { LinearMeter, type LinearMeterProps } from '../linear-meter/LinearMeter';

/** One row: a value against its limit or target, drawn as an inline linear meter. */
export interface MeterRow {
  /** Kept across renders; the index when left out. */
  id?: string;
  /** The name. */
  label: ReactNode;
  value: number;
  /** The limit or the target; not needed with `bound="none"`. */
  max?: number;
  scale?: number;
  unit?: string;
  /** A limit (the default, as the registry's rows), a target, or neither: how many of the whole. */
  bound?: 'limit' | 'target' | 'none';
  /** The status or the category whose number it is: the fill takes its hue. */
  status?: LinearMeterProps['status'];
  category?: LinearMeterProps['category'];
  /** Left out, it follows from the value, as LinearMeter's does. */
  state?: 'under' | 'over';
  /** The note's words in place of the bound's, as LinearMeter's `note`. */
  note?: ReactNode;
  /** Zero in the middle of the track, as LinearMeter's `sides`: in every row, or in none. */
  sides?: LinearMeterProps['sides'];
  /** Where the row goes: the row is a link around its meter (a page that shows the value in detail). */
  href?: string;
  /** The row's own data attributes (`'data-id': 'far'`), written on its <li>. */
  [data: `data-${string}`]: string | number | boolean | undefined;
}

/** 측정기 목록 (Meter list): several values against their limits, the names, tracks and values lined up in columns.
    Registry: `meter-list` in src/lib/ui/topics/indicators.ts. */
export interface MeterListProps extends Omit<HTMLAttributes<HTMLUListElement>, 'children'> {
  density?: 'regular' | 'compact';
  /** `none`: no line between the rows, for a few bars in a box. */
  rules?: 'hair' | 'none';
  /** The rows, top to bottom. */
  items: MeterRow[];
}

export function MeterList({
  density = 'regular',
  rules = 'hair',
  items,
  className,
  ...rest
}: MeterListProps) {
  return (
    <ul
      className={cx('ui-meter-list', className)}
      {...dataProps({ density, rules: rules === 'none' ? rules : undefined })}
      {...rest}
    >
      {items.map(({ id, label, bound = 'limit', href, ...row }, i) => {
        const { value, max, scale, unit, status, category, state, note, sides, ...more } = row;
        // only the row's data-* go on the <li>; any other key of a loosely typed row is left
        const data = Object.fromEntries(
          Object.entries(more).filter(([k]) => k.startsWith('data-')),
        );
        const meter = (
          <LinearMeter
            layout="inline"
            bound={bound}
            {...{ value, max, scale, unit, status, category, state, note, sides }}
          >
            {label}
          </LinearMeter>
        );
        return (
          <li key={id ?? String(i)} {...data}>
            {href !== undefined ? (
              // a link takes its name from its content, where a meter gives its value, not its name: name it
              <a
                className="ui-meter-list__link"
                href={href}
                {...(typeof label === 'string' ? { 'aria-label': label } : {})}
              >
                {meter}
              </a>
            ) : (
              meter
            )}
          </li>
        );
      })}
    </ul>
  );
}
