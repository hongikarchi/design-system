import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { countFigure, countTable, type CountGiven } from '../../lib/ui/count-figure';
import { moveMark } from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 세는 점 (Count dots): how many are they, and who? A dot each, in fives, in groups with their name and number. Above
    sixty in all a dot stands for ten or more, and the chart says so; `per` says for how many, and with 1 up to 150 stay
    one by one. Seats of a fixed number are `SeatSquares`.
    Registry: `count-dots` in src/lib/ui/topics/charts.ts. */
export interface CountDotsProps
  extends CountGiven, Omit<HTMLAttributes<HTMLDivElement>, 'children' | keyof CountGiven> {
  /** Who they are, for a screen reader (도자기 수업에 온 사람). */
  label: string;
  /** `fill` takes the height of the place it stands in, a group an even part of it. */
  height?: 'own' | 'fill';
  /** `table`: the same counts as a table. */
  view?: 'chart' | 'table';
}

export function CountDots({
  label,
  groups,
  unit,
  per,
  height,
  view = 'chart',
  className,
  style,
  onKeyDown,
  ...rest
}: CountDotsProps) {
  const root = useOneStop();
  const fill = height === 'fill' ? height : undefined;
  const table = view === 'table';
  const { rows, most, note } = countFigure({ groups, unit, per });
  return (
    <div
      ref={root}
      className={cx('ui-count-dots', className)}
      {...dataProps({
        height: fill,
        per: per && !table ? 'own' : undefined,
        view: table ? view : undefined,
      })}
      style={table ? style : ({ '--_n': most, ...style } as CSSProperties)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      {table ? (
        <FigureTable label={label} {...countTable({ groups, unit })} />
      ) : (
        <>
          <ul className="ui-count-dots__groups" aria-label={label}>
            {rows.map((r, i) => (
              <li key={i}>
                <div className="ui-count-dots__words" aria-hidden="true">
                  <span>{r.name}</span>
                  <b {...dataProps({ unknown: r.unknown ? 'true' : undefined })}>{r.amount}</b>
                  {r.change && <small>{r.change}</small>}
                </div>
                <span
                  className="ui-count-dots__dots ui-tooltip-anchor"
                  {...dataProps({
                    crossed: r.crossed ? 'true' : undefined,
                    none: r.fives.length ? undefined : 'true',
                    category: r.category,
                  })}
                  role="img"
                  aria-label={r.said.join(', ')}
                  tabIndex={i ? -1 : 0}
                >
                  {r.fives.map((five, k) => (
                    <span key={k}>
                      {five.map((dot, n) => (
                        <i key={n} {...dataProps({ rest: dot === 'rest' ? 'true' : undefined })} />
                      ))}
                    </span>
                  ))}
                  <Tooltip>{r.said.join('\n')}</Tooltip>
                </span>
              </li>
            ))}
          </ul>
          {note && <p className="ui-count-dots__note">{note}</p>}
        </>
      )}
    </div>
  );
}
