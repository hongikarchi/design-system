import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { cx, dataProps } from '../../lib/ui/react';
import { LinearMeter } from '../linear-meter/LinearMeter';

/** One row: a value against its limit or target, drawn as an inline linear meter. */
export interface MeterRow {
  /** Kept across renders; the index when left out. */
  id?: string;
  /** The name. */
  label: ReactNode;
  value: number;
  max: number;
  scale?: number;
  unit?: string;
  /** A limit (the default, as the registry's rows) or a target. */
  bound?: 'limit' | 'target';
  /** Left out, it follows from the value, as LinearMeter's does. */
  state?: 'under' | 'over';
}

/** 측정기 목록 (Meter list): several values against their limits, the names, tracks and values lined up in columns.
    Registry: `meter-list` in src/lib/ui/topics/indicators.ts. */
export interface MeterListProps extends Omit<HTMLAttributes<HTMLUListElement>, 'children'> {
  density?: 'regular' | 'compact';
  /** The rows, top to bottom. */
  items: MeterRow[];
}

export function MeterList({ density = 'regular', items, className, ...rest }: MeterListProps) {
  return (
    <ul className={cx('ui-meter-list', className)} {...dataProps({ density })} {...rest}>
      {items.map(({ id, label, bound = 'limit', ...m }, i) => (
        <li key={id ?? String(i)}>
          <LinearMeter layout="inline" bound={bound} {...m}>
            {label}
          </LinearMeter>
        </li>
      ))}
    </ul>
  );
}
