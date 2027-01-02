import { useLayoutEffect, useRef, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { limitFigure, limitTable, type LimitGiven } from '../../lib/ui/limit-figure';
import { placeNames } from '../../lib/ui/name-place';
import { cx, dataProps } from '../../lib/ui/react';
import { DotMark, DotNotes } from '../dot-map/DotMark';
import { FigureTable } from '../table/FigureTable';

/** 한도 점 그래프 (Limit dots): when did it go over the limit? A dot for each time, at its day, and the limit as a line with
    its words. Those beyond it are large and dark and, up to eight, have their days beside them; under the chart stands how
    many they are. What lies within the limit is small and pale, above sixty a dot for ten.
    Registry: `limit-dots` in src/lib/ui/topics/charts.ts. */
export interface LimitDotsProps
  extends LimitGiven, Omit<HTMLAttributes<HTMLDivElement>, 'children' | keyof LimitGiven> {
  /** What the amounts are, for a screen reader (답을 기다린 시간). */
  label: string;
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** `table`: every time in full, and how many broke the limit. */
  view?: 'chart' | 'table';
}

const styleOf = (vars: Record<string, number>) => vars as CSSProperties;

export function LimitDots({
  label,
  times,
  limit,
  unit,
  counted,
  height,
  view = 'chart',
  className,
  onKeyDown,
  ...rest
}: LimitDotsProps) {
  const given = { times, limit, unit, counted };
  const fill = height === 'fill' ? height : undefined;
  const chart = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (view === 'chart' ? placeNames(chart.current!) : undefined));
  if (view === 'table')
    return (
      <div
        className={cx('ui-limit-dots ui-dot-map', className)}
        {...dataProps({ height: fill, view })}
        onKeyDown={onKeyDown}
        {...rest}
      >
        <FigureTable label={label} {...limitTable(given)} />
      </div>
    );
  const figure = limitFigure(given);
  return (
    <div
      ref={chart}
      className={cx('ui-limit-dots ui-dot-map', className)}
      {...dataProps({ height: fill })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <div className="ui-dot-map__frame" aria-hidden="true" />
      <div className="ui-dot-map__ticks" data-axis="y" aria-hidden="true">
        {figure.lines.map((l) => (
          <span key={l.at} style={styleOf({ '--_at': l.at })}>
            {l.words}
          </span>
        ))}
      </div>
      <div className="ui-dot-map__plot">
        <div
          className="ui-dot-map__split"
          aria-hidden="true"
          style={styleOf({ '--_y': figure.limit.y })}
        >
          <i />
        </div>
        <ul aria-label={`${label}, ${figure.limit.said}`}>
          {figure.dots.map((d, i) => (
            <DotMark key={i} dot={d} place={{ '--_x': d.x, '--_y': d.y }} />
          ))}
        </ul>
        {figure.dots.map(
          (d, i) =>
            d.label && (
              <span
                key={i}
                className="ui-dot-map__name"
                data-mark="true"
                data-at={i}
                aria-hidden="true"
                style={styleOf({ '--_x': d.x, '--_y': d.y })}
              >
                <i />
                {d.label}
              </span>
            ),
        )}
      </div>
      <div className="ui-limit-dots__limit" aria-hidden="true">
        <span style={styleOf({ '--_y': figure.limit.y })}>
          {figure.limit.words} <b>{figure.limit.amount}</b>
        </span>
      </div>
      <div className="ui-dot-map__ticks" data-axis="x" aria-hidden="true">
        {figure.ticks.map((t) => (
          <span key={t.at} style={styleOf({ '--_at': t.at })}>
            {t.words}
          </span>
        ))}
      </div>
      <DotNotes sizes={figure.sizes} missing={figure.missing} />
    </div>
  );
}
