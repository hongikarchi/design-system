import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { fullAmount, splitFigure } from '../../lib/ui/figures';
import { cx, dataProps, type PartCategory } from '../../lib/ui/react';
import { Tooltip } from '../tooltip/Tooltip';

/** One part of the whole. */
export interface SplitPart {
  /** Kept across renders; the index when left out. */
  id?: string;
  label: string;
  /** `null` where it is not known: its row says 모름, and the shares are of what is known. One below zero has its amount
      in its row, no share and no place in the bar. */
  value: number | null;
  /** What is known of it where `value` is null (3명 미만): its row says this in place of 모름. */
  known?: string;
  /** The group it belongs to (식비): under its name stands its share of that group too (식비 가운데 62%). Parts of one group
      stand side by side in the order given. */
  group?: string;
  /** The share it should have, in percent. */
  target?: number;
  /** It is too far from its target, as the caller judges: the target takes the colour of what is off its target. */
  off?: boolean;
  /** Its step: 1 to 4 from strong to pale, 5 white, 6 grey, 7 to 12 the same with stripes; its place in the order when
      left out. */
  tone?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  /** The hue it has in every chart, for parts without an order; it goes before `tone`. With one on any part, those with
      neither get a free hue. `rest`: the grey of what is left over, after steps or hues alike. */
  category?: PartCategory;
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
  /** Digits after the point of a share; 0 when left out. */
  digits?: 0 | 1;
  /** `beside`: an amount stands in the line of its name in a narrow place too, so that a row is no higher for it. For short
      names. When left out it goes under the name there. `none`: the values are shares already, all of the whole, so no
      amount stands beside a share. */
  amounts?: 'own' | 'beside' | 'none';
  /** `plain`: no stripes, which tell the seventh part and those after it from the first six: give these a `category`. The
      theme value `--figure-pattern: 0` says so for a whole product. High contrast keeps them. */
  fill?: 'pattern' | 'plain';
  /** `fill` takes the height of the place it stands in, a row an even part of it, down to what can be read. */
  height?: 'own' | 'fill';
}

export function SplitBar({
  label,
  parts,
  unit = '',
  digits,
  amounts,
  fill,
  height,
  className,
  ...rest
}: SplitBarProps) {
  const shares = splitFigure(parts, digits);
  const bare = amounts === 'none';
  const key = (i: number) => parts[i]!.id ?? String(i);
  return (
    <div
      className={cx('ui-split-bar', className)}
      {...dataProps({
        height: height === 'fill' ? height : undefined,
        amounts: amounts === 'own' ? undefined : amounts,
        fill: fill === 'plain' ? fill : undefined,
      })}
      {...rest}
    >
      <div className="ui-split-bar__bar" aria-hidden="true">
        {shares.map(
          (s, i) =>
            s.share > 0 && (
              <span
                key={key(i)}
                className="ui-split-bar__part ui-tooltip-anchor"
                {...dataProps({ tone: s.tone, category: s.category })}
                style={{ '--_run': s.share } as CSSProperties}
              >
                <Tooltip>
                  {`${parts[i]!.label} ${s.words}${s.within ? `\n${s.within}` : ''}`}
                </Tooltip>
              </span>
            ),
        )}
      </div>
      <ul className="ui-split-bar__rows" aria-label={label}>
        {parts.map((p, i) => (
          <li key={key(i)}>
            <i
              className="ui-split-bar__swatch"
              {...dataProps({ tone: shares[i]!.tone, category: shares[i]!.category })}
              aria-hidden="true"
            />
            <span className="ui-split-bar__name">
              {p.label}
              {shares[i]!.within && <small>{shares[i]!.within}</small>}
            </span>
            {!bare && (
              <span className="ui-split-bar__amount">
                {p.value === null ? (p.known ?? '모름') : fullAmount(p.value, unit)}
              </span>
            )}
            <b className="ui-split-bar__share">
              {!bare || shares[i]!.words
                ? shares[i]!.words
                : p.value === null
                  ? (p.known ?? '모름')
                  : fullAmount(p.value, unit || '%')}
            </b>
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
