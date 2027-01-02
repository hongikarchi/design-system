import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import {
  beforeAfterFigure,
  beforeAfterTable,
  type BeforeAfterGiven,
} from '../../lib/ui/before-after-figure';
import { moveMark } from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { DotMark, DotNotes } from '../dot-map/DotMark';
import { FigureTable } from '../table/FigureTable';

/** 앞뒤 점 그래프 (Before and after): is it different after the day of a change? A dot for each single time on both sides of
    that day, and the average of each side as a line with its amount. An average of fewer than five says on how many it
    stands. It shows a difference, never a cause: the title says no more than that either. In a narrow place the sides
    stand under each other, over one scale. With a `date` on every time it runs along the days instead, at any width,
    the two averages in words side by side over it. `zone` shades what lies under or over a limit.
    Registry: `before-after` in src/lib/ui/topics/charts.ts. */
export interface BeforeAfterProps
  extends
    BeforeAfterGiven,
    Omit<HTMLAttributes<HTMLDivElement>, 'children' | keyof BeforeAfterGiven> {
  /** What the amounts are, for a screen reader (하루에 온 손님). */
  label: string;
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** `table`: every time in full, and the two averages. */
  view?: 'chart' | 'table';
}

const styleOf = (vars: Record<string, number>) => vars as CSSProperties;

export function BeforeAfter({
  label,
  before,
  after,
  unit,
  even,
  zone,
  counted,
  height,
  view = 'chart',
  className,
  onKeyDown,
  ...rest
}: BeforeAfterProps) {
  const root = useOneStop();
  const given = { before, after, unit, even, zone, counted };
  const fill = height === 'fill' ? height : undefined;
  if (view === 'table')
    return (
      <div
        className={cx('ui-before-after', className)}
        {...dataProps({ height: fill, view })}
        onKeyDown={onKeyDown}
        {...rest}
      >
        <FigureTable label={label} {...beforeAfterTable(given)} />
      </div>
    );
  const figure = beforeAfterFigure(given);
  return (
    <div
      ref={root}
      className={cx('ui-before-after', className)}
      {...dataProps({ form: figure.days ? 'dates' : undefined, height: fill })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <div
        className="ui-before-after__body"
        style={figure.days && (figure.days.columns as CSSProperties)}
      >
        <div className="ui-before-after__axis" aria-hidden="true">
          {figure.lines.map((l) => (
            <span key={l.v} style={styleOf({ '--_v': l.v })}>
              {l.words}
            </span>
          ))}
        </div>
        {figure.sides.map((s) => (
          <div
            key={s.kind}
            className="ui-before-after__side"
            data-side={s.kind}
            style={styleOf({ '--_n': s.slots })}
          >
            <div className="ui-before-after__head">
              <span>{s.name}</span>
              {s.average && (
                <span
                  className="ui-before-after__mean"
                  {...dataProps({ few: s.average.few ? 'true' : undefined })}
                >
                  <i aria-hidden="true" />
                  {s.average.words} <b>{s.average.amount}</b>
                </span>
              )}
            </div>
            <div className="ui-before-after__plot">
              {figure.zone && (
                <span
                  className="ui-before-after__zone"
                  style={styleOf({ '--_from': figure.zone.from, '--_to': figure.zone.to })}
                />
              )}
              {figure.lines.map((l) => (
                <i key={l.v} className="ui-before-after__rule" style={styleOf({ '--_v': l.v })} />
              ))}
              {figure.even && (
                <i className="ui-before-after__even" style={styleOf({ '--_v': figure.even.v })} />
              )}
              {s.average && (
                <i
                  className="ui-before-after__average"
                  {...dataProps({ few: s.average.few ? 'true' : undefined })}
                  style={styleOf({ '--_v': s.average.v })}
                />
              )}
              <ul aria-label={`${label}, ${s.name}`}>
                {s.dots.map((d, i) => (
                  <DotMark key={i} dot={d} place={{ '--_t': d.t, '--_v': d.v }} />
                ))}
              </ul>
            </div>
          </div>
        ))}
        {figure.even && (
          <div className="ui-before-after__even-words">
            <span style={styleOf({ '--_v': figure.even.v })}>{figure.even.words}</span>
          </div>
        )}
        {figure.days && (
          <div className="ui-before-after__days" aria-hidden="true">
            {figure.days.ticks.map((t) => (
              <span
                key={t.at}
                {...dataProps({ end: t.end || undefined })}
                style={styleOf({ '--_at': t.at })}
              >
                {t.words}
              </span>
            ))}
          </div>
        )}
      </div>
      <DotNotes sizes={figure.sizes} missing={figure.missing} />
    </div>
  );
}
