import { useLayoutEffect, useRef, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import { placeWords } from '../../lib/ui/amount-place';
import {
  lineFigure,
  moveMark,
  tableFigure,
  type LinePoint,
  type RangeWords,
} from '../../lib/ui/figures';
import { cx, dataProps } from '../../lib/ui/react';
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
    Registry: `line-chart` in src/lib/ui/topics/indicators.ts. */
export interface LineChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What the line is, for a screen reader (달마다 남은 돈). */
  label: string;
  /** The months in order, usually twelve: `month` is `YYYY-MM`, or `YYYY-MM-DD` for days; `value` null where there is
      none: a gap, of which the table says the `reason` or what is `known`. Past twelve months the years stand under their names.
      `name` is what the axis calls a point that is no single month or day (37주); `atLeast`, that only the least it can be
      is known. */
  points: LinePoint[];
  /** After the amount in full (원, ㎡). */
  unit?: string;
  /** How high it is: `m` in a panel among others, `l` for the one large thing of a screen. */
  size?: 'm' | 'l';
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** The amount to reach: a line across, with its words (목표 1,000만). */
  target?: number;
  /** What the edges of the range are called, in a few words (한 번씩 더, 그대로); 높으면 and 낮으면 when left out. */
  rangeWords?: RangeWords;
  /** For a sum that may fall below zero: zero is in the scale and has a line of its own. */
  zero?: boolean;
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
    points,
    unit,
    size = 'm',
    height,
    target,
    rangeWords,
    zero: _zero,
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
      <FigureTable label={label} {...tableFigure(points, unit, target, marks, rangeWords)} />
    </div>
  );
}

function Lines({
  label,
  points,
  unit = '',
  size = 'm',
  height,
  target,
  rangeWords,
  zero,
  marks: given = [],
  notes: listed,
  className,
  style,
  onKeyDown,
  ...rest
}: Omit<LineChartProps, 'view'>) {
  const figure = lineFigure(points, unit, target, { zero, rangeWords });
  const { lines, path, marks, spots, periods, room, end, forecast, range, target: goal } = figure;
  const notes = noteFigure(
    given,
    points.map((p) => p.month),
  );
  const plot = useRef<HTMLDivElement>(null);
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
  const ends = [end && endOf(end), forecast && !range && endOf(forecast.end, true)];
  const inPlot = [end, forecast?.end].map((e) => !!e && e.x < 100);
  return (
    <div
      className={cx('ui-line-chart', className)}
      {...dataProps({
        size,
        height: height === 'fill' ? height : undefined,
        marks: notes.length ? 'true' : undefined,
        notes: listed === 'page' ? listed : undefined,
      })}
      style={{ '--_n': points.length, ...style } as CSSProperties}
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
          {range && <path className="ui-line-chart__range" d={range.ground} />}
          {range?.bounds.map((d) => (
            <path
              key={d}
              className="ui-line-chart__bound"
              {...dataProps({ known: range.known ? 'true' : undefined })}
              d={d}
            />
          ))}
          <path d={path} />
          {forecast && <path d={forecast.path} data-forecast="true" />}
        </svg>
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
      {range && (
        <div
          className="ui-line-chart__ends"
          aria-hidden="true"
          {...dataProps({ words: rangeWords ? 'own' : undefined })}
        >
          {range.ends.map((e) => (
            <span key={e.kind} data-kind={e.kind} style={{ '--_place': e.place } as CSSProperties}>
              {e.name} <b>{e.words}</b>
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
            <span key={p.x} style={{ '--_x': p.x } as CSSProperties}>
              {p.words}
            </span>
          ))}
        </div>
      )}
      <NoteList notes={notes} />
    </div>
  );
}
