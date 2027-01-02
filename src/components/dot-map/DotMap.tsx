import { useLayoutEffect, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { mapFigure, mapTable, type MapGiven } from '../../lib/ui/map-figure';
import { placeNames } from '../../lib/ui/name-place';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { FigureTable } from '../table/FigureTable';
import { DotMark, DotNotes } from './DotMark';

/** 점 지도 (Dot map): where things crowd over two amounts, with the four quarters named; or, with `equal`, whether what was
    expected came true. `size` makes a third amount the area of each dot. Up to eight dots have their names beside them, of more only those with `mark`; every dot says its
    amounts on hover, on focus and on a tap, and the arrow keys go from dot to dot. Above sixty one dot stands for ten.
    Registry: `dot-map` in src/lib/ui/topics/charts.ts. */
export interface DotMapProps
  extends MapGiven, Omit<HTMLAttributes<HTMLDivElement>, 'children' | keyof MapGiven> {
  /** What the dots are, for a screen reader (화분마다 팔린 수와 남는 돈). */
  label: string;
  /** `fill` takes the height of the place it stands in. With `equal` the chart is a square and stands in its middle. */
  height?: 'own' | 'fill';
  /** `table`: the same things as a table, both amounts in full. */
  view?: 'chart' | 'table';
}

const styleOf = (vars: Record<string, number | string>) => vars as CSSProperties;

export function DotMap({ view = 'chart', ...props }: DotMapProps) {
  if (view === 'chart') return <Dots {...props} />;
  const {
    label,
    dots,
    x,
    y,
    size,
    quarters: _q,
    split: _s,
    equal: _e,
    counted: _c,
    ...more
  } = props;
  const { height, className, ...rest } = more;
  return (
    <div
      className={cx('ui-dot-map', className)}
      {...dataProps({ height: height === 'fill' ? height : undefined, view })}
      {...rest}
    >
      <FigureTable label={label} {...mapTable({ dots, x, y, size })} />
    </div>
  );
}

function Dots({
  label,
  dots,
  x,
  y,
  size,
  quarters,
  split,
  equal,
  counted,
  height,
  className,
  onKeyDown,
  ...rest
}: Omit<DotMapProps, 'view'>) {
  const figure = mapFigure({ dots, x, y, size, quarters, split, equal, counted });
  const { corners, lines, grounds } = figure;
  const named = figure.dots
    .map((d, i) => ({ ...d, i }))
    .filter((d) => d.named)
    .sort((a, b) => Number(b.mark) - Number(a.mark));
  const root = useOneStop();
  useLayoutEffect(() => placeNames(root.current!));
  return (
    <div
      ref={root}
      className={cx('ui-dot-map', className)}
      {...dataProps({
        form: figure.equal ? 'equal' : undefined,
        height: height === 'fill' ? height : undefined,
        sized: figure.sized ? 'true' : undefined,
        grounds: grounds.length ? 'true' : undefined,
      })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <AxisName axis="y" {...figure.yName} />
      <div className="ui-dot-map__frame" aria-hidden="true" />
      {corners && (
        <Corners edge="top" left={corners.topLeft} right={corners.topRight} grounds={grounds} />
      )}
      <Ticks axis="y" ticks={figure.yTicks} />
      <div className="ui-dot-map__plot">
        <Grounds of={grounds} />
        {lines && (
          <div
            className="ui-dot-map__split"
            aria-hidden="true"
            style={styleOf({ '--_x': lines.x, '--_y': lines.y })}
          >
            <i />
            <i />
          </div>
        )}
        {figure.equal && (
          <svg
            className="ui-dot-map__equal"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 100L100 0" />
          </svg>
        )}
        <ul aria-label={label}>
          {figure.dots.map((d, i) => (
            <DotMark key={i} dot={d} place={d.place} />
          ))}
        </ul>
        {named.map((d) => (
          <span
            key={d.i}
            className="ui-dot-map__name"
            {...dataProps({ mark: d.mark ? 'true' : undefined, at: String(d.i) })}
            aria-hidden="true"
            style={styleOf({ '--_x': d.x, '--_y': d.y })}
          >
            <i />
            {d.name}
          </span>
        ))}
      </div>
      {corners && (
        <Corners
          edge="bottom"
          left={corners.bottomLeft}
          right={corners.bottomRight}
          grounds={grounds}
        />
      )}
      <Ticks axis="x" ticks={figure.xTicks} />
      <AxisName axis="x" {...figure.xName} />
      <DotNotes sizes={figure.sizes} missing={figure.missing} />
    </div>
  );
}

function AxisName({ axis, name, line }: { axis: 'x' | 'y'; name: string; line?: string }) {
  return (
    <div className="ui-dot-map__axis-name" data-axis={axis} aria-hidden="true">
      {name}
      {line && (
        <>
          {' '}
          <small>{line}</small>
        </>
      )}
    </div>
  );
}

function Ticks({ axis, ticks }: { axis: 'x' | 'y'; ticks: { at: number; words: string }[] }) {
  return (
    <div className="ui-dot-map__ticks" data-axis={axis} aria-hidden="true">
      {ticks.map((t) => (
        <span key={t.at} style={styleOf({ '--_at': t.at })}>
          {t.words}
        </span>
      ))}
    </div>
  );
}

type Ground = ReturnType<typeof mapFigure>['grounds'][number];

function Grounds({ of }: { of: Ground[] }) {
  return of.map((g) => (
    <i
      key={g.edge + g.side}
      className="ui-dot-map__ground"
      data-category={g.category}
      data-edge={g.edge}
      data-side={g.side}
      aria-hidden="true"
      style={styleOf(g.at)}
    />
  ));
}

function Corners({
  edge,
  left,
  right,
  grounds,
}: {
  edge: 'top' | 'bottom';
  left: string;
  right: string;
  grounds: Ground[];
}) {
  if (!left && !right) return null;
  return (
    <div className="ui-dot-map__corners" data-edge={edge}>
      <Grounds of={grounds.filter((g) => g.edge === edge)} />
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}
