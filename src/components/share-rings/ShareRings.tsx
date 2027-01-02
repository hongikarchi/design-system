import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { ringFigure, ringTable, type RingsGiven, type RingSize } from '../../lib/ui/ring-figure';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 몫 고리 (Share rings): how do the shares of two to five groups of different size compare? A ring each, its area as the
    size of the group, the share filled and written in it. A group too small for its share to be read is drawn larger than
    it is, and the chart names it. One group alone is a `Gauge`.
    Registry: `share-rings` in src/lib/ui/topics/charts.ts. */
export interface ShareRingsProps
  extends RingsGiven, Omit<HTMLAttributes<HTMLDivElement>, 'children' | keyof RingsGiven> {
  /** What the shares are of, for a screen reader (나이마다 다시 온 사람). */
  label: string;
  /** `s`: small rings in one row with the share under each, for a small card; how many they are is said on hover, on
      focus and on a tap. */
  size?: RingSize;
  /** `fill`: the small rings are as large as their place lets them be, up to those of `m`. */
  width?: 'own' | 'fill';
  /** `fill` takes the height of the place it stands in; the rings stand in its middle. */
  height?: 'own' | 'fill';
  /** `table`: the same groups as a table. */
  view?: 'chart' | 'table';
}

const RING = 'M50 7a43 43 0 0 1 0 86a43 43 0 0 1 0-86';

export function ShareRings({
  label,
  groups,
  unit,
  size = 'm',
  width,
  height,
  view = 'chart',
  className,
  onKeyDown,
  ...rest
}: ShareRingsProps) {
  const root = useOneStop();
  const table = view === 'table';
  const small = size === 's';
  const wide = small && width === 'fill';
  const { rings, note } = ringFigure({ groups, unit }, size);
  return (
    <div
      ref={root}
      className={cx('ui-share-rings', className)}
      {...dataProps({
        size: small ? size : undefined,
        width: wide ? width : undefined,
        height: height === 'fill' ? height : undefined,
        view: table ? view : undefined,
      })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      {table ? (
        <FigureTable label={label} {...ringTable({ groups, unit })} />
      ) : (
        <>
          <ul
            className="ui-share-rings__rings"
            aria-label={label}
            style={{ '--_n': rings.length } as CSSProperties}
          >
            {rings.map((r, i) => (
              <li
                key={i}
                {...dataProps({
                  mark: r.mark ? 'true' : undefined,
                  faded: r.faded ? 'true' : undefined,
                })}
              >
                <span
                  className="ui-share-rings__ring ui-tooltip-anchor"
                  {...dataProps({
                    category: r.category,
                    unknown: r.unknown ? 'true' : undefined,
                  })}
                  style={
                    {
                      [wide ? '--_part' : '--_d']: wide ? r.part : `${r.d}rem`,
                      '--_at': r.share?.at ?? 0,
                    } as CSSProperties
                  }
                  role="img"
                  aria-label={r.said.join(', ')}
                  tabIndex={r.stop ? 0 : -1}
                >
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle className="ui-share-rings__track" cx="50" cy="50" r="43" />
                    <path className="ui-share-rings__rim" d={RING} pathLength={100} />
                    <path className="ui-share-rings__value" d={RING} pathLength={100} />
                    <circle className="ui-share-rings__edge" cx="50" cy="50" r="50" />
                    <circle className="ui-share-rings__edge" cx="50" cy="50" r="36" />
                  </svg>
                  {!small && (
                    <span className="ui-share-rings__share">
                      <b>{r.share?.percent ?? '–'}</b>
                      {r.share?.bound && <small>{r.share.bound}</small>}
                    </span>
                  )}
                  <Tooltip>{r.said.join('\n')}</Tooltip>
                </span>
                <span className="ui-share-rings__words" aria-hidden="true">
                  {small ? (
                    <>
                      <span>{r.name}</span>
                      <b>{r.brief}</b>
                    </>
                  ) : (
                    <>
                      <b>{r.name}</b>
                      <span>{r.count}</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {note && <p className="ui-share-rings__note">{note}</p>}
        </>
      )}
    </div>
  );
}
