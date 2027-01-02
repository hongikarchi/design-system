import { Fragment, useLayoutEffect, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { placeWords } from '../../lib/ui/amount-place';
import {
  lineFigure,
  moveMark,
  tableFigure,
  type LinePoint,
  type LineSeries,
  type RangeWords,
} from '../../lib/ui/figures';
import { linesFigure } from '../../lib/ui/lines-figure';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps, type Category } from '../../lib/ui/react';
import { noteFigure, placeNotes, type TimeNote } from '../../lib/ui/time-notes';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';
import { NoteList, NoteMarks } from './TimeNotes';

/** 선 그래프 (Line chart): how one amount went from month to month. The last month that has a figure is the current one: its
    dot is larger and its amount stands beside it, in short (922만). Each month says its amount in full on hover, on
    focus and on a tap; the arrow keys go from month to month. It fills the width it stands in, on any panel.
    Months marked `forecast` go on from it, dashed; with `low` and `high` they stand in a light range between two dashed
    lines, each with its word and amount at the end. Months that are known may have `low` and `high` too: the line of what
    came then runs inside what was expected, or out of it.
    Several lines in one chart are `series`, each in the hue of its category and broken in a way of its own, with its name
    and its last amount at its end; where the chart is narrow these stand over it. A month then says all of them.
    Registry: `line-chart` in src/lib/ui/topics/indicators.ts. */
export interface LineChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What the line is, for a screen reader (달마다 남은 돈). */
  label: string;
  /** The months in order, usually twelve: `month` is `YYYY-MM`, or `YYYY-MM-DD` for days; `value` null where there is
      none: a gap, of which the table says the `reason` or what is `known`. Past twelve months the years stand under their names.
      `name` is what the axis calls a point that is no single month or day (37주); `atLeast`, that only the least it can be
      is known. */
  points?: LinePoint[];
  /** Instead of `points`: two to six lines on one scale, each with its `name` and its `points`, and a `category` for the
      hue it has in every chart. Of their points `low` and `high` are not drawn. */
  series?: LineSeries[];
  /** After the amount in full (원, ㎡). */
  unit?: string;
  /** How high it is: `m` in a panel among others, `l` for the one large thing of a screen, `s` in a small card, with
      the least and the greatest amount of the axis alone, and a dot for the current month and the last one expected. */
  size?: 'm' | 'l' | 's';
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** The amount to reach: a line across, with its words (목표 1,000만). */
  target?: number;
  /** What the edges of the range are called, in a few words (한 번씩 더, 그대로); 높으면 and 낮으면 when left out. `middle` is
      the name of the line between them, 예상 when left out. */
  rangeWords?: RangeWords;
  /** For a sum that may fall below zero: zero is in the scale and has a line of its own. */
  zero?: boolean;
  /** A light ground from zero to the line; zero is then in the scale. For one line, not for `series`. */
  area?: boolean;
  /** `plain`: the lines of `series` are all whole, told by colour and by their names; the theme value
      `--figure-pattern: 0` says so for a whole product. High contrast keeps them broken. */
  fill?: 'pattern' | 'plain';
  /** The hue of the one line, with its dots, its ground and its range: whose it is in every chart. Each of `series` has
      its own. */
  category?: Category;
  /** `none`: no amount stands at the end of the line, where the page says it already. The ends of a range, and of
      `series`, keep their names. */
  amounts?: 'own' | 'none';
  /** What was done and when (새 메뉴): an upright line at its month with a number, and its words beside the number or,
      where they do not fit, in a list under the chart; the number says them too, on hover, on focus and on a tap. */
  marks?: TimeNote[];
  /** `page`: the page lists the marks itself, so the list under the chart is for a screen reader only. Give each mark the
      `number` it has in that list. */
  notes?: 'chart' | 'page';
  /** `table`: the same figures as a table, every one of them in full. A page puts a SegmentedControl (차트, 표) in the
      panel's head and gives its value here. */
  view?: 'chart' | 'table';
}

const at = (y: number, x?: number) =>
  ({ '--_y': y, ...(x === undefined ? {} : { '--_x': x }) }) as CSSProperties;

export function LineChart({ view = 'chart', ...props }: LineChartProps) {
  if (view === 'chart') return <Lines {...props} />;
  const {
    label,
    points = [],
    series,
    unit,
    size = 'm',
    height,
    target,
    rangeWords,
    zero: _zero,
    area: _area,
    fill: _fill,
    category: _category,
    amounts: _amounts,
    marks,
    notes: _,
    className,
    ...rest
  } = props;
  return (
    <div
      className={cx('ui-line-chart', className)}
      {...dataProps({ size, height: height === 'fill' ? height : undefined, view })}
      {...rest}
    >
      <FigureTable
        label={label}
        {...tableFigure(series ?? points, unit, target, marks, rangeWords)}
      />
    </div>
  );
}

function Lines({
  label,
  points = [],
  series,
  unit = '',
  size = 'm',
  height,
  target,
  rangeWords,
  zero,
  area,
  fill,
  category,
  amounts,
  marks: given = [],
  notes: listed,
  className,
  style,
  onKeyDown,
  ...rest
}: Omit<LineChartProps, 'view'>) {
  const several = series && linesFigure(series, unit, target, { zero });
  const figure = several ?? lineFigure(points, unit, target, { zero, area, rangeWords });
  const { lines, path, marks, spots, periods, room, end, forecast, range, target: goal } = figure;
  const notes = noteFigure(
    given,
    marks.map((m) => m.key),
  );
  const plot = useOneStop();
  useLayoutEffect(() => placeWords(plot.current!.parentElement!));
  useLayoutEffect(() => placeNotes(plot.current!.parentElement!));
  const endOf = (e: NonNullable<typeof end>, ahead = false) => (
    <b
      className="ui-line-chart__end"
      aria-hidden="true"
      {...dataProps({ side: e.side, forecast: ahead ? 'true' : undefined })}
      style={at(e.y, e.x < 100 ? e.x : undefined)}
    >
      {e.words}
      {ahead && <small>예상</small>}
    </b>
  );
  const bare = amounts === 'none';
  const ends = bare ? [] : [end && endOf(end), forecast && !range && endOf(forecast.end, true)];
  const inPlot = [end, forecast?.end].map((e) => !!e && e.x < 100);
  return (
    <div
      className={cx('ui-line-chart', className)}
      {...dataProps({
        size,
        height: height === 'fill' ? height : undefined,
        marks: notes.length ? 'true' : undefined,
        notes: listed === 'page' ? listed : undefined,
        series: several ? 'true' : undefined,
        fill: fill === 'plain' ? fill : undefined,
        category: several || category === undefined ? undefined : String(category),
      })}
      style={
        {
          '--_n': marks.length,
          ...(several && { '--_k': several.series.length }),
          ...style,
        } as CSSProperties
      }
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <div className="ui-line-chart__axis" aria-hidden="true">
        {lines.map((l) => (
          <span key={l.y} style={at(l.y)}>
            {l.words}
          </span>
        ))}
      </div>
      <div ref={plot} className="ui-line-chart__plot">
        {lines.map((l) => (
          <i
            key={l.y}
            className="ui-line-chart__rule"
            {...dataProps({ zero: l.zero ? 'true' : undefined })}
            style={at(l.y)}
          />
        ))}
        <svg
          className="ui-line-chart__line"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {figure.area && <path className="ui-line-chart__area" d={figure.area} />}
          {range && <path className="ui-line-chart__range" d={range.ground} />}
          {range?.bounds.map((d) => (
            <path
              key={d}
              className="ui-line-chart__bound"
              {...dataProps({ known: range.known ? 'true' : undefined })}
              d={d}
            />
          ))}
          {!several && <path d={path} />}
          {several?.series.map((s, i) => (
            <Fragment key={i}>
              {s.path && (
                <path
                  className="ui-line-chart__course"
                  data-category={s.category}
                  data-dash={s.dash}
                  d={s.path}
                />
              )}
              {s.forecast && (
                <path
                  className="ui-line-chart__course"
                  data-category={s.category}
                  data-dash={s.dash}
                  data-ahead="true"
                  d={s.forecast}
                />
              )}
            </Fragment>
          ))}
          {forecast && <path d={forecast.path} data-forecast="true" />}
        </svg>
        {several?.series.map((s, i) =>
          s.dots.map((d) => (
            <i
              key={`${i} ${d.x}`}
              className="ui-line-chart__point"
              data-category={s.category}
              {...dataProps({ forecast: d.forecast ? 'true' : undefined })}
              style={at(d.y, d.x)}
            />
          )),
        )}
        {goal && (
          <span
            className="ui-line-chart__target"
            aria-hidden="true"
            data-at={goal.at}
            data-side={goal.side}
            style={at(goal.y)}
          >
            <span>{goal.words}</span>
          </span>
        )}
        <NoteMarks notes={notes} />
        <ul aria-label={goal ? `${label}, ${goal.full}` : label}>
          {spots.map((m) => (
            <li key={m.key}>
              <span
                className="ui-line-chart__dot ui-tooltip-anchor"
                {...dataProps({
                  now: m.now ? 'true' : undefined,
                  forecast: m.forecast ? 'true' : undefined,
                  least: m.atLeast ? 'true' : undefined,
                  dotless: m.bare ? 'true' : undefined,
                  quiet: size === 's' && m.quiet ? 'true' : undefined,
                })}
                role="img"
                aria-label={m.words}
                tabIndex={m.stop ? 0 : -1}
                style={at(m.y, m.x)}
              >
                <Tooltip side={m.side}>{m.tip}</Tooltip>
              </span>
            </li>
          ))}
        </ul>
        {inPlot[0] && ends[0]}
        {inPlot[1] && ends[1]}
      </div>
      {!inPlot[0] && ends[0]}
      {!inPlot[1] && ends[1]}
      {several && (
        <div className="ui-line-chart__ends" aria-hidden="true">
          {several.ends.map((e, i) => (
            <span key={i} style={{ '--_place': e.place } as CSSProperties}>
              <svg
                className="ui-line-chart__line ui-line-chart__swatch"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <path
                  className="ui-line-chart__course"
                  data-category={e.category}
                  data-dash={e.dash}
                  d="M0 50H100"
                />
              </svg>
              {e.name}
              {!bare && (
                <>
                  {' '}
                  <b>{e.words}</b>
                </>
              )}
            </span>
          ))}
        </div>
      )}
      {range && (
        <div
          className="ui-line-chart__ends"
          aria-hidden="true"
          {...dataProps({ words: rangeWords && !bare ? 'own' : undefined })}
        >
          {range.ends.map((e) => (
            <span key={e.kind} data-kind={e.kind} style={{ '--_place': e.place } as CSSProperties}>
              {e.name}
              {!bare && (
                <>
                  {' '}
                  <b>{e.words}</b>
                </>
              )}
            </span>
          ))}
        </div>
      )}
      <div
        className="ui-line-chart__months"
        aria-hidden="true"
        {...dataProps({ named: room ? 'true' : undefined })}
        style={room ? ({ '--_short': `${room}em` } as CSSProperties) : undefined}
      >
        {marks.map((m) => (
          <span
            key={m.key}
            {...dataProps({
              now: m.now ? 'true' : undefined,
              whole: m.whole ? 'true' : undefined,
            })}
            style={{ '--_x': m.x, '--_room': m.room } as CSSProperties}
          >
            {m.name}
            <i>{m.suffix}</i>
          </span>
        ))}
      </div>
      {periods.length > 0 && (
        <div className="ui-line-chart__periods" aria-hidden="true">
          {periods.map((p) => (
            <span key={p.x} style={{ '--_x': p.x, '--_room': p.room } as CSSProperties}>
              {p.words}
            </span>
          ))}
        </div>
      )}
      <NoteList notes={notes} />
    </div>
  );
}
