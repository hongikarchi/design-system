import { useLayoutEffect, useRef, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { mapFigure, mapTable, type MapGiven } from '../../lib/ui/map-figure';
import { placeNames } from '../../lib/ui/name-place';
import { cx, dataProps } from '../../lib/ui/react';
import { FigureTable } from '../table/FigureTable';
import { DotMark, DotNotes } from './DotMark';

/** 점 지도 (Dot map): where things crowd over two amounts, with the four quarters named; or, with `equal`, whether what was
    expected came true. Up to eight dots have their names beside them, of more only those with `mark`; every dot says its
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
  const { label, dots, x, y, quarters: _q, split: _s, equal: _e, counted: _c, ...more } = props;
  const { height, className, ...rest } = more;
  return (
    <div
      className={cx('ui-dot-map', className)}
      {...dataProps({ height: height === 'fill' ? height : undefined, view })}
      {...rest}
    >
      <FigureTable label={label} {...mapTable({ dots, x, y })} />
    </div>
  );
}

function Dots({
  label,
  dots,
  x,
  y,
  quarters,
  split,
  equal,
  counted,
  height,
  className,
  onKeyDown,
  ...rest
}: Omit<DotMapProps, 'view'>) {
  const figure = mapFigure({ dots, x, y, quarters, split, equal, counted });
  const { corners, lines } = figure;
  const named = figure.dots
    .map((d, i) => ({ ...d, i }))
    .filter((d) => d.named)
    .sort((a, b) => Number(b.mark) - Number(a.mark));
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => placeNames(root.current!));
  return (
    <div
      ref={root}
      className={cx('ui-dot-map', className)}
      {...dataProps({
        form: figure.equal ? 'equal' : undefined,
        height: height === 'fill' ? height : undefined,
      })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <AxisName axis="y" {...figure.yName} />
      <div className="ui-dot-map__frame" aria-hidden="true" />
      {corners && <Corners edge="top" left={corners.topLeft} right={corners.topRight} />}
      <Ticks axis="y" ticks={figure.yTicks} />
      <div className="ui-dot-map__plot">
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
            <DotMark key={i} dot={d} place={{ '--_x': d.x, '--_y': d.y }} />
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
      {corners && <Corners edge="bottom" left={corners.bottomLeft} right={corners.bottomRight} />}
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

function Corners({ edge, left, right }: { edge: 'top' | 'bottom'; left: string; right: string }) {
  if (!left && !right) return null;
  return (
    <div className="ui-dot-map__corners" data-edge={edge}>
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}
