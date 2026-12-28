import type { HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

const ARC = 'M8 50a42 42 0 0 1 84 0';
const RING = 'M50 8a42 42 0 0 1 0 84a42 42 0 0 1 0-84';

/** The limit's tick on the half ring, as the registry's tick(max): between radius 36 and 48 at the limit's angle. */
function tick(limit: number) {
  const a = Math.PI * (1 - limit / 100);
  const pt = (r: number) => [(50 + r * Math.cos(a)).toFixed(1), (50 - r * Math.sin(a)).toFixed(1)];
  const [x1, y1] = pt(36);
  const [x2, y2] = pt(48);
  return <line className="ui-gauge__limit" x1={x1} y1={y1} x2={x2} y2={y2} />;
}

/** 게이지 (Gauge): how close one value is to its limit, on a half ring. Registry: `gauge` in
    src/lib/ui/topics/indicators.ts. Value and limit are percents of the ring (0 to 100); indicators.css draws the
    fill from --_at and --_max. */
export interface GaugeProps extends HTMLAttributes<HTMLDivElement> {
  /** `half` (the default) is a value near its limit. `ring` is a share of a whole, the number in the middle of a full
      ring: it has no tick, and needs no `limit`. */
  form?: 'half' | 'ring';
  /** The shown state, for pictures and the Figma variant. The look follows `value` and `limit`: past the limit the
      fill turns the danger colour and the readout says so (data-over), as the registry draws it. */
  state?: 'within' | 'over';
  /** The value, in percent. */
  value: number;
  /** The limit, in percent. */
  limit?: number;
  /** What the value is (건폐율), for a screen reader (the meter's aria-label). */
  label?: string;
}

export function Gauge({
  form = 'half',
  state = 'within',
  value,
  limit,
  label,
  className,
  style,
  ...rest
}: GaugeProps) {
  const ring = form === 'ring';
  const over = limit !== undefined && value > limit;
  const path = ring ? RING : ARC;
  return (
    <div
      className={cx('ui-gauge', className)}
      {...dataProps({ form: ring ? form : undefined, state, over: over ? '' : undefined })}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-label={label}
      style={
        { '--_at': value, '--_max': limit, ...style } as HTMLAttributes<HTMLDivElement>['style']
      }
      {...rest}
    >
      <svg viewBox={ring ? '0 0 100 100' : '0 0 100 56'} aria-hidden="true">
        <path className="ui-gauge__track" d={path} pathLength={100} />
        <path className="ui-gauge__value" d={path} pathLength={100} />
        {!ring && limit !== undefined && tick(limit)}
      </svg>
      <span className="ui-gauge__read">
        <b className="ui-tabular" data-v="">
          {ring ? (
            <>
              {value}
              <small>%</small>
            </>
          ) : (
            `${value}%`
          )}
        </b>
        {!ring && limit !== undefined && (
          <small>
            {over && uiIcon('x-circle', 's')}
            {over ? `한도 ${limit}% 초과` : `한도 ${limit}%`}
          </small>
        )}
      </span>
    </div>
  );
}
