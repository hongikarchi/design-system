import { Fragment, useLayoutEffect, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { limitFigure, limitTable, type LimitGiven } from '../../lib/ui/limit-figure';
import { placeNames } from '../../lib/ui/name-place';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { DotMark, DotNotes } from '../dot-map/DotMark';
import { FigureTable } from '../table/FigureTable';

/** 한도 점 그래프 (Limit dots): when did it go over the limit? A dot for each time, at its day, and the limit as a line with
    its words. Those beyond it are large and dark and, up to eight, have their days beside them; over the chart stands how
    many they are. Without a `date` on every time they stand in their order. Times of a `stretch` have their average as a
    line, drawn as in `BeforeAfter`, and in words over the chart. What lies within the limit is small and pale, above sixty a dot for ten.
    Registry: `limit-dots` in src/lib/ui/topics/charts.ts. */
export interface LimitDotsProps
  extends LimitGiven, Omit<HTMLAttributes<HTMLDivElement>, 'children' | keyof LimitGiven> {
  /** What the amounts are, for a screen reader (답을 기다린 시간). */
  label: string;
  /** `beside`: the average of each stretch stands at its line, where there is room for all of them; else they stay in
      the words over the chart. */
  averages?: 'own' | 'beside';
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
  averages,
  height,
  view = 'chart',
  className,
  onKeyDown,
  ...rest
}: LimitDotsProps) {
  const given = { times, limit, unit, counted };
  const fill = height === 'fill' ? height : undefined;
  const chart = useOneStop();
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
  const beside = averages === 'beside' && figure.stretches.length > 0;
  return (
    <div
      ref={chart}
      className={cx('ui-limit-dots ui-dot-map', className)}
      {...dataProps({ height: fill, averages: beside ? averages : undefined })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      {figure.stretches.length > 0 && (
        <ul className="ui-limit-dots__means" aria-label="구간마다 평균">
          {figure.stretches.map((s) => (
            <li key={s.name}>
              {s.name}{' '}
              {s.average && (
                <span
                  className="ui-before-after__mean"
                  {...dataProps({
                    few: s.average.few ? 'true' : undefined,
                    category: s.category,
                  })}
                >
                  <i aria-hidden="true" />
                  {s.average.words} <b>{s.average.amount}</b>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="ui-dot-map__frame" aria-hidden="true" />
      <div className="ui-dot-map__ticks" data-axis="y" aria-hidden="true">
        {figure.lines.map((l) => (
          <span key={l.at} style={styleOf({ '--_at': l.at })}>
            {l.words}
          </span>
        ))}
      </div>
      <div className="ui-dot-map__plot">
        {figure.limit && (
          <div
            className="ui-dot-map__split"
            aria-hidden="true"
            style={styleOf({ '--_y': figure.limit.y })}
          >
            <i />
          </div>
        )}
        {figure.stretches.map((s, i) => (
          <Fragment key={s.name}>
            {i > 0 && <i className="ui-limit-dots__turn" style={styleOf({ '--_x': s.from })} />}
            {s.average && (
              <i
                className="ui-limit-dots__average"
                {...dataProps({
                  few: s.average.few ? 'true' : undefined,
                  category: s.category,
                })}
                style={styleOf({ '--_y': s.average.y, '--_from': s.from, '--_to': s.to })}
              />
            )}
            {beside && s.average && (
              <span
                className="ui-limit-dots__mean"
                aria-hidden="true"
                style={styleOf({ '--_y': s.average.y, '--_from': s.from, '--_to': s.to })}
              >
                {s.average.words} <b>{s.average.amount}</b>
              </span>
            )}
          </Fragment>
        ))}
        <ul aria-label={figure.limit ? `${label}, ${figure.limit.said}` : label}>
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
      {figure.limit && (
        <div className="ui-limit-dots__limit" aria-hidden="true">
          <span style={styleOf({ '--_y': figure.limit.y })}>
            {figure.limit.words} <b>{figure.limit.amount}</b>
          </span>
        </div>
      )}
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
