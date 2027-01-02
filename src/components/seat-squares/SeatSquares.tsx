import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { cx, dataProps } from '../../lib/ui/react';
import { seatFigure, type Seat, type SeatGiven } from '../../lib/ui/seat-figure';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 자리 네모 (Seat squares): how many seats of a class are taken, held and free: a square a seat, in fives, and the counts
    in words beside them. With a `goal` the free seats up to it and the taken ones past it look their own way. More taken than there are seats stands under a line and is said (2명 넘침). For up to 40 seats;
    above that no squares are drawn: take a `completion-meter`, or a `split-bar` where seats are held.
    The picture is one mark: it says the counts and their shares on hover, on focus and on a tap.
    Registry: `seat-squares` in src/lib/ui/topics/charts.ts. */
export interface SeatSquaresProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>, SeatGiven {
  /** Whose seats they are, for a screen reader (도자기 수업의 자리). */
  label: string;
  /** `s`: small enough for a `StatTile` (`chart`), whose figure is the count: the squares alone; what they are is said
      on hover, on focus and on a tap. Above 40 seats there are no squares, and the counts stand there. */
  size?: 'm' | 's';
  /** `fill` takes the height of the place it stands in; the squares grow with it. */
  height?: 'own' | 'fill';
  /** `table`: the same counts as a table. */
  view?: 'chart' | 'table';
}

const Square = ({ kind, parts = [] }: Partial<Seat>) => (
  <i data-kind={kind} data-parts={parts.length ? 'true' : undefined}>
    {parts.map((p) => (
      <b
        key={p.kind}
        data-kind={p.kind}
        style={{ '--_from': p.from, '--_to': p.to } as CSSProperties}
      />
    ))}
  </i>
);
const Block = ({ fives, over }: { fives: Seat[][]; over?: boolean }) => (
  <span className="ui-seat-squares__block" {...dataProps({ over: over ? 'true' : undefined })}>
    {fives.map((five, i) => (
      <span key={i}>
        {five.map((seat, k) => (
          <Square key={k} {...seat} />
        ))}
      </span>
    ))}
  </span>
);

export function SeatSquares({
  label,
  of,
  taken,
  known,
  held,
  goal,
  unit,
  names,
  size,
  height,
  view = 'chart',
  className,
  style,
  ...rest
}: SeatSquaresProps) {
  const figure = seatFigure({ of, taken, known, held, goal, unit, names });
  const fill = height === 'fill' ? height : undefined;
  if (view === 'table')
    return (
      <div
        className={cx('ui-seat-squares', className)}
        {...dataProps({ height: fill, view })}
        style={style}
        {...rest}
      >
        <FigureTable label={label} {...figure.table} />
      </div>
    );
  const small = size === 's';
  const { blocks, fives, beyond, count, aim, keys, said } = figure;
  return (
    <div
      className={cx('ui-seat-squares', className)}
      {...dataProps({ height: fill, size: small ? size : undefined })}
      style={{ '--_blocks': blocks, ...style } as CSSProperties}
      {...rest}
    >
      <div
        className="ui-seat-squares__body ui-tooltip-anchor"
        role="img"
        aria-label={[label, ...said].join(', ')}
        tabIndex={0}
      >
        {fives.length > 0 && (
          <span className="ui-seat-squares__seats">
            <Block fives={fives} />
            {beyond.length > 0 && <Block fives={beyond} over />}
          </span>
        )}
        {!(small && fives.length) && (
          <div className="ui-seat-squares__words">
            <span className="ui-seat-squares__count">
              <b>{count.taken}</b> / {count.of}
              {aim && <small>{aim}</small>}
            </span>
            <ul className="ui-seat-squares__keys">
              {keys.map((k) => (
                <li key={k.kind}>
                  <Square kind={k.kind} />
                  <span>{k.name}</span>
                  {k.count && <b>{k.count}</b>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <Tooltip>{said.join('\n')}</Tooltip>
      </div>
    </div>
  );
}
