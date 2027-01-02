import { useLayoutEffect, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { placeEnds } from '../../lib/ui/name-place';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { slopeFigure, slopeTable, type SlopeGiven } from '../../lib/ui/slope-figure';
import { DotNotes } from '../dot-map/DotMark';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 앞뒤 선 그래프 (Slope chart): many things at two times, a line from before to after for each, with its name and its amount
    at both ends. Words that would touch stand apart, a fine line leads to them, and a long name goes on in the next line.
    `mark` one or two, and the others are grey. Registry: `slope-chart` in src/lib/ui/topics/charts.ts. */
export interface SlopeChartProps
  extends SlopeGiven, Omit<HTMLAttributes<HTMLDivElement>, 'children' | keyof SlopeGiven> {
  /** What the amounts are, for a screen reader (물건마다 두 달의 판 돈). */
  label: string;
  /** `fill` takes the height of the place it stands in, down to what its words need. */
  height?: 'own' | 'fill';
  /** `table`: both amounts in full, and what has changed. */
  view?: 'chart' | 'table';
}

const styleOf = (vars: Record<string, number | string>) => vars as CSSProperties;

export function SlopeChart({ view = 'chart', ...props }: SlopeChartProps) {
  if (view === 'chart') return <Slopes {...props} />;
  const { label, things, times, unit, counted: _c, zero: _z, height, className, ...rest } = props;
  return (
    <div
      className={cx('ui-slope-chart', className)}
      {...dataProps({ height: height === 'fill' ? height : undefined, view })}
      {...rest}
    >
      <FigureTable label={label} {...slopeTable({ things, times, unit })} />
    </div>
  );
}

function Slopes({
  label,
  things,
  times,
  unit,
  counted,
  zero: fromZero,
  height,
  className,
  style,
  onKeyDown,
  ...rest
}: Omit<SlopeChartProps, 'view'>) {
  const figure = slopeFigure({ things, times, unit, counted, zero: fromZero });
  const { lines, before, after, missing, zero } = figure;
  const root = useOneStop();
  useLayoutEffect(() => placeEnds(root.current!));
  return (
    <div
      ref={root}
      className={cx('ui-slope-chart', className)}
      {...dataProps({
        height: height === 'fill' ? height : undefined,
        zero: zero === undefined ? undefined : 'true',
      })}
      style={{ ...styleOf({ '--_n': lines.length }), ...style }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <div className="ui-slope-chart__time" data-end="before">
        {times[0]}
      </div>
      <div className="ui-slope-chart__time" data-end="after">
        {times[1]}
      </div>
      <Ends end="before" words={before} />
      <Leads end="before" words={before} />
      {zero !== undefined && (
        <div className="ui-slope-chart__zero" aria-hidden="true">
          <i style={styleOf({ '--_y': zero })}>
            <span>0</span>
          </i>
        </div>
      )}
      <ul className="ui-slope-chart__plot" aria-label={label}>
        {lines.map((l) => (
          <li key={l.key} {...toneOf(l)}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d={`M0 ${l.from}L100 ${l.to}`} />
            </svg>
            <i style={styleOf({ '--_y': l.from })} />
            <span
              className="ui-slope-chart__dot ui-tooltip-anchor"
              role="img"
              aria-label={l.words}
              tabIndex={l.stop ? 0 : -1}
              style={styleOf({ '--_y': l.to })}
            >
              <Tooltip side="left">{l.tip}</Tooltip>
            </span>
          </li>
        ))}
      </ul>
      <Leads end="after" words={after} />
      <Ends end="after" words={after} />
      <DotNotes missing={missing} />
    </div>
  );
}

type Words = ReturnType<typeof slopeFigure>['before'];
const toneOf = ({ mark, faded }: { mark: boolean; faded: boolean }) =>
  dataProps({ mark: mark ? 'true' : undefined, faded: faded ? 'true' : undefined });

function Ends({ end, words }: { end: string; words: Words }) {
  return (
    <ul className="ui-slope-chart__ends" data-end={end} aria-hidden="true">
      {words.map((w) => (
        <li key={w.key} {...toneOf(w)} style={styleOf({ '--_y': w.y, '--_place': w.place })}>
          <span>{w.name}</span> <b>{w.words}</b>
        </li>
      ))}
    </ul>
  );
}

function Leads({ end, words }: { end: string; words: Words }) {
  return (
    <div className="ui-slope-chart__leads" data-end={end} aria-hidden="true">
      {words.map((w) => (
        <i key={w.key} style={styleOf({ '--_y': w.y, '--_place': w.place })} />
      ))}
    </div>
  );
}
