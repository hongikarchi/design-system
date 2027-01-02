import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { fullAmount, splitFigure } from '../../lib/ui/figures';
import { cx, dataProps } from '../../lib/ui/react';
import { Tooltip } from '../tooltip/Tooltip';

/** One part of the whole. */
export interface SplitPart {
  /** Kept across renders; the index when left out. */
  id?: string;
  label: string;
  /** `null` where it is not known: its row says 모름, and the shares are of what is known. */
  value: number | null;
  /** What is known of it where `value` is null (3명 미만): its row says this in place of 모름. */
  known?: string;
  /** The share it should have, in percent. */
  target?: number;
  /** It is too far from its target, as the caller judges: the target takes the colour of what is off its target. */
  off?: boolean;
  /** Its step: 1 to 4 from strong to pale, 5 white, 6 grey, 7 to 12 the same with stripes; its place in the order when
      left out. */
  tone?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
}

/** 나눔 막대 (Split bar): how a whole is split: one bar in its parts, in one hue from strong to pale, then white and grey,
    and under it a row for each part with its amount, its share and the share it should have. The order is the caller's
    (by size, or by risk). Registry: `split-bar` in src/lib/ui/topics/indicators.ts. */
export interface SplitBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What is split, for a screen reader (맡긴 돈). */
  label: string;
  parts: SplitPart[];
  /** After the amount (원, ㎡). */
  unit?: string;
  /** `fill` takes the height of the place it stands in, a row an even part of it, down to what can be read. */
  height?: 'own' | 'fill';
}

export function SplitBar({ label, parts, unit = '', height, className, ...rest }: SplitBarProps) {
  const shares = splitFigure(parts);
  const key = (i: number) => parts[i]!.id ?? String(i);
  return (
    <div
      className={cx('ui-split-bar', className)}
      {...dataProps({ height: height === 'fill' ? height : undefined })}
      {...rest}
    >
      <div className="ui-split-bar__bar" aria-hidden="true">
        {shares.map(
          (s, i) =>
            s.share > 0 && (
              <span
                key={key(i)}
                className="ui-split-bar__part ui-tooltip-anchor"
                data-tone={s.tone}
                style={{ '--_run': s.share } as CSSProperties}
              >
                <Tooltip>{`${parts[i]!.label} ${s.words}`}</Tooltip>
              </span>
            ),
        )}
      </div>
      <ul className="ui-split-bar__rows" aria-label={label}>
        {parts.map((p, i) => (
          <li key={key(i)}>
            <i className="ui-split-bar__swatch" data-tone={shares[i]!.tone} aria-hidden="true" />
            <span className="ui-split-bar__name">{p.label}</span>
            <span className="ui-split-bar__amount">
              {p.value === null ? (p.known ?? '모름') : fullAmount(p.value, unit)}
            </span>
            <b className="ui-split-bar__share">{shares[i]!.words}</b>
            {p.target !== undefined && (
              <span
                className="ui-split-bar__target"
                {...dataProps({ off: p.off ? 'true' : undefined })}
              >
                {`목표 ${p.target}%`}
                {p.off && <span className="ui-vh"> 벗어남</span>}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
