import { useId, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { meterFigure, type MeterGiven } from '../../lib/ui/meter-figure';
import { cx, dataProps, uiIcon, type Category } from '../../lib/ui/react';

import type { WorkStatus } from '../status-tag/StatusTag';

/** 가로 막대 측정기 (Linear meter): one value against a limit or a target on a straight track, the value in tabular figures and a
    note that says the limit or target. With `sides` it grows to both sides of zero. Registry: `linear-meter` in src/lib/ui/topics/indicators.ts. */
export interface LinearMeterProps
  extends
    Omit<HTMLAttributes<HTMLDivElement>, 'children'>,
    Pick<MeterGiven, 'sides' | 'maxWords' | 'endWords'> {
  /** Stacked puts the name over the track; inline puts name, track and value on one line (a meter list's rows). */
  layout?: 'stacked' | 'inline';
  /** Whether `max` is a limit not to pass or a target to reach. `none`: there is neither, only a value on its scale (how
      many of the whole): no tick and no note. */
  bound?: 'limit' | 'target' | 'none';
  /** The status whose number it is, or the category (by its number): the fill takes its hue. */
  status?: WorkStatus;
  category?: Category;
  /** Past the limit (the fill turns the danger colour) or at the target (the note takes a tick). Left out, it follows
      from the value: over a limit when `value > max`, at a target when `value >= max`. */
  state?: 'under' | 'over';
  /** The value, in `unit`. */
  value: number;
  /** The limit or the target, in `unit`; not needed with `bound="none"`. */
  max?: number;
  /** The value at the track's right end, in `unit`. */
  scale?: number;
  /** The unit after the value and the limit (%, m, 장). The value and the limit are grouped by threes (12,480). */
  unit?: string;
  /** The words of the note under the track, in place of the bound's (한도 60%). The sign before them (past a limit, at
      a target) stays. A string is also read after the value; other content leaves the bound's words there. */
  note?: ReactNode;
  /** The name. A string is also the meter's accessible name; other content names it by reference, unless the caller
      gives `aria-label` or `aria-labelledby`. */
  children?: ReactNode;
}

const on = (set: boolean) => (set ? 'true' : undefined);

export function LinearMeter({
  layout = 'stacked',
  bound = 'limit',
  status,
  category,
  state,
  value,
  max,
  scale = 100,
  unit,
  note,
  sides,
  maxWords,
  endWords,
  children,
  className,
  style,
  ...rest
}: LinearMeterProps) {
  const id = useId();
  const own = note != null && note !== '' ? note : undefined;
  const f = meterFigure(
    { layout, bound, state, value, max, scale, unit, sides, maxWords, endWords },
    own !== undefined,
    typeof own === 'string' ? own : undefined,
  );
  const row = f.atMax ?? f.atEnd ?? f.ends;
  const named = typeof children === 'string';
  // A name the caller gives wins over the label's.
  const byRef = !named && rest['aria-label'] == null && rest['aria-labelledby'] == null;
  return (
    <div
      className={cx('ui-linear-meter', className)}
      {...dataProps({
        layout,
        bound,
        state: f.state,
        status,
        category: category == null ? undefined : String(category),
        sides: on(!!sides),
        falls: on(f.falls),
        words: on(!!row),
      })}
      role="meter"
      aria-valuemin={f.from}
      aria-valuemax={scale}
      aria-valuenow={value}
      aria-valuetext={f.said}
      {...(named ? { 'aria-label': children } : byRef ? { 'aria-labelledby': id } : {})}
      style={{ '--_at': f.at, '--_max': f.max, ...style } as CSSProperties}
      {...rest}
    >
      <span className="ui-linear-meter__label" {...(byRef ? { id } : {})}>
        {children}
      </span>
      <span className="ui-linear-meter__track" aria-hidden="true">
        <i className="ui-linear-meter__fill" />
        {f.marks.map((side) => (
          <i key={side ?? ''} className="ui-linear-meter__limit" data-side={side} />
        ))}
      </span>
      <b className="ui-linear-meter__value ui-tabular">{f.amount}</b>
      {row && (
        <span className="ui-linear-meter__words" aria-hidden="true">
          {f.atMax && <span data-side={f.maxSide}>{f.atMax}</span>}
          {f.atEnd && <span>{f.atEnd}</span>}
          {f.ends?.map((words) => (
            <span key={words}>{words}</span>
          ))}
        </span>
      )}
      {(f.words ?? own) !== undefined && (
        <small className="ui-linear-meter__note">
          {f.over && uiIcon(bound === 'target' ? 'check-circle' : 'x-circle', 's')}
          {own ?? f.words}
        </small>
      )}
    </div>
  );
}
