import { useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import {
  columnFigure,
  huesOf,
  moveMark,
  stopAt,
  tableFigure,
  type MonthFigure,
  type MonthSeries,
} from '../../lib/ui/figures';
import { namedColumns, namedTable, type NamedFigure } from '../../lib/ui/named-columns-figure';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

export { sharedScale } from '../../lib/ui/figures';

/** 달 기둥 (Column chart): one amount a month, a column each; only the current month, the last that has a figure, is filled
    with ink. A negative amount hangs from the line at zero. There is no value axis unless `axis` asks for one: the total
    stands over the chart in its panel. Two or three amounts a month stand side by side as `series`, each in its category
    colour and pattern, with their names over the chart. A month to come (`forecast`) is hollow and one that still runs
    (`unfinished`) pale, both with a broken edge and their words over the chart. Charts side by side are compared by giving each the same `min` and `max`:
    `const scale = sharedScale(a, b, c)`, then `<ColumnChart points={a} {...scale} />`.
    What is no month (월 화 수; 1시간 안, 1~6시간) comes as `things`, in an order of their own: a name under each column, its
    amount over it, and the one the title speaks of filled with ink. `of` is the larger amount it is a part of, a hollow
    column around it. `before` is a level mark at the amount of the last
    period, as in `RankBars`, and a thing that still runs is `unfinished`, as a month is.
    Each month says its amount on hover, on focus and on a tap; the arrow keys go from month to month. With
    `onSelect` a month is chosen by a press.
    Registry: `column-chart` in src/lib/ui/topics/indicators.ts. */
export interface ColumnChartProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'onSelect'
> {
  /** What the columns are, for a screen reader (달마다 쓴 돈). */
  label: string;
  /** The months in order: `month` is `YYYY-MM`, or `YYYY-MM-DD` for days; `value` null where there is none, with the
      `reason` if it is not known, or what is `known` of it (3명 미만); `forecast` for what is expected, `unfinished` for what a month has so far. Past twelve
      months the years stand under their names. */
  points?: MonthFigure[];
  /** Instead of `points`: two or three amounts a month, each with its `name` and its `points`, and a `category` for the
      hue it has in every chart. */
  series?: MonthSeries[];
  /** Instead of `points`: columns that are no months, in the order they have (weekdays, hours, steps of an amount). Each has
      a `name`, in up to two lines; `mark` is the one the title speaks of, `mark: 'category'` in the full colour of its
      `category` while the others are light. What is not known is `null`, with the `reason`
      or what is `known`, which stands in its place. Their amounts stand over them, under the chart's foot where any has a `before` or an `of`,
      or with `axis` beside the chart. */
  things?: NamedFigure[];
  /** The chosen month, as its `month` is written. Given, the chart follows it (with `onSelect`); left out, the chart keeps
      its own choice. */
  selected?: string | null;
  /** Called with a month when it is pressed, or chosen with Enter or Space: the months of `points` or `series` are then
      buttons. */
  onSelect?: (month: string) => void;
  /** What `before` of the `things` is, as the legend says it (지난달). */
  beforeLabel?: string;
  /** What `of` of the `things` is, as the legend says it (자리). */
  ofLabel?: string;
  /** After the amount in full (원, ㎡). */
  unit?: string;
  /** The scale it shares with others; left out, its own values and zero. */
  min?: number;
  max?: number;
  /** Four or five lines with their amounts at the left. */
  axis?: boolean;
  /** `plain`: no patterns, the series are told by colour alone; the theme value `--figure-pattern: 0` says so for a whole
      product. High contrast keeps them. */
  fill?: 'pattern' | 'plain';
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** `table`: the same figures as a table, every one of them in full. A page puts a SegmentedControl (차트, 표) in the
      panel's head and gives its value here. */
  view?: 'chart' | 'table';
}

type Column = Pick<
  ReturnType<typeof columnFigure>['marks'][number],
  'below' | 'empty' | 'unknown' | 'top' | 'height'
> & { kind?: 'forecast' | 'unfinished' };

const stateOf = (c: Column) => ({
  below: c.below ? 'true' : undefined,
  empty: c.empty ? 'true' : undefined,
  unknown: c.unknown ? 'true' : undefined,
  ...(c.kind && { [c.kind]: 'true' }),
});
const placeOf = (c: Pick<Column, 'top' | 'height'>) =>
  ({ '--_top': c.top, '--_run': c.height }) as CSSProperties;

/** The lines of the value axis and their amounts. */
function Axis({ lines }: { lines: { y: number; words: string }[] }) {
  return (
    <>
      <div className="ui-column-chart__axis" aria-hidden="true">
        {lines.map((l) => (
          <span key={l.y} style={{ '--_y': l.y } as CSSProperties}>
            {l.words}
          </span>
        ))}
      </div>
      <div className="ui-column-chart__rules" aria-hidden="true">
        {lines.map((l) => (
          <i key={l.y} style={{ '--_y': l.y } as CSSProperties} />
        ))}
      </div>
    </>
  );
}

export function ColumnChart({
  label,
  points = [],
  series,
  things,
  selected,
  onSelect,
  beforeLabel,
  ofLabel,
  unit = '',
  min,
  max,
  axis,
  fill,
  height,
  view = 'chart',
  className,
  style,
  onKeyDown,
  ...rest
}: ColumnChartProps) {
  const root = useOneStop();
  const [own, setOwn] = useState<string | null>(null);
  const [first] = useState(selected);
  const chosen = selected !== undefined ? selected : own;
  if (view === 'table')
    return (
      <div
        className={cx('ui-column-chart', className)}
        {...dataProps({ height: height === 'fill' ? height : undefined, view })}
        style={style}
        onKeyDown={onKeyDown}
        {...rest}
      >
        <FigureTable
          label={label}
          {...(things
            ? namedTable(things, unit, beforeLabel, ofLabel)
            : tableFigure(series ?? points, unit))}
        />
      </div>
    );
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    moveMark(e);
  };
  if (things) {
    const named = namedColumns(things, { min, max, axis }, unit, beforeLabel, ofLabel);
    return (
      <div
        ref={root}
        className={cx('ui-column-chart', className)}
        {...dataProps({ height: height === 'fill' ? height : undefined, named: 'true' })}
        style={
          {
            '--_n': things.length,
            '--_zero': named.zero,
            ...named.vars,
            ...style,
          } as CSSProperties
        }
        onKeyDown={keys}
        {...rest}
      >
        {named.legend.length > 0 && (
          <div className="ui-column-chart__legend" aria-hidden="true">
            {named.legend.map((l) => (
              <span key={l.kind}>
                <i className="ui-column-chart__swatch" {...dataProps({ [l.kind]: 'true' })} />
                {l.words}
              </span>
            ))}
          </div>
        )}
        {axis && <Axis lines={named.lines} />}
        <ul className="ui-column-chart__plot" aria-label={label}>
          {named.columns.map((c, i) => (
            <li key={i}>
              {c.of && (
                <i
                  className="ui-column-chart__of"
                  aria-hidden="true"
                  {...dataProps({ below: c.of.below ? 'true' : undefined })}
                  style={placeOf(c.of)}
                />
              )}
              <span
                className="ui-column-chart__column ui-tooltip-anchor"
                {...dataProps({
                  category: c.category,
                  mark: c.mark,
                  quiet: c.quiet ? 'true' : undefined,
                  ...stateOf(c),
                })}
                role="img"
                aria-label={c.words}
                tabIndex={c.stop ? 0 : -1}
                style={placeOf(c)}
              >
                <Tooltip side={c.side}>{c.tip}</Tooltip>
              </span>
              {c.before !== undefined && (
                <i
                  className="ui-column-chart__before"
                  aria-hidden="true"
                  style={{ '--_y': c.before } as CSSProperties}
                />
              )}
              {c.known && (
                <b
                  className="ui-column-chart__amount"
                  aria-hidden="true"
                  data-unknown="true"
                  style={{ ...placeOf(c), '--_x': c.x } as CSSProperties}
                >
                  {c.known}
                </b>
              )}
              {c.amount && (
                <b
                  className="ui-column-chart__amount"
                  aria-hidden="true"
                  {...dataProps({
                    below: c.below ? 'true' : undefined,
                    kept: c.kept ? 'true' : undefined,
                  })}
                  style={{ ...placeOf(c), '--_x': c.x } as CSSProperties}
                >
                  {c.amount}
                </b>
              )}
            </li>
          ))}
        </ul>
        {named.feet && (
          <div className="ui-column-chart__feet" aria-hidden="true">
            {named.columns.map((c, i) => (
              <b
                key={i}
                {...dataProps({
                  unknown: c.unknown ? 'true' : undefined,
                  kept: c.kept ? 'true' : undefined,
                })}
                style={{ '--_x': c.x } as CSSProperties}
              >
                {c.foot}
              </b>
            ))}
          </div>
        )}
        <div className="ui-column-chart__names" aria-hidden="true">
          {named.columns.map((c, i) => (
            <span
              key={i}
              {...dataProps({ mark: c.mark ? 'true' : undefined })}
              style={{ '--_x': c.x, '--_room': c.room } as CSSProperties}
            >
              {c.pieces}
            </span>
          ))}
        </div>
      </div>
    );
  }
  const figure = columnFigure(series ?? points, { min, max, axis }, unit);
  const { zero, lines, marks, periods, legend } = figure;
  const hues = huesOf(series ?? []);
  /* the stop of the Tab key at first; then the keys and a press move it */
  const stop = marks.some((m) => m.key === first) ? first : marks.find((m) => m.now)?.key;
  const press = (month: string, mark: HTMLElement) => {
    stopAt(mark, mark.closest('ul')!.querySelectorAll('button'));
    setOwn(month);
    onSelect!(month);
  };
  return (
    <div
      ref={root}
      className={cx('ui-column-chart', className)}
      {...dataProps({
        height: height === 'fill' ? height : undefined,
        fill: fill === 'plain' ? fill : undefined,
      })}
      style={
        {
          '--_n': marks.length,
          ...(series && { '--_s': series.length }),
          '--_zero': zero,
          ...style,
        } as CSSProperties
      }
      onKeyDown={keys}
      {...rest}
    >
      {(series || legend.length > 0) && (
        <div className="ui-column-chart__legend" aria-hidden="true">
          {series?.map((s, i) => (
            <span key={s.name}>
              <i
                data-category={hues[i]!.category}
                className="ui-column-chart__swatch"
                style={hues[i]!.style as CSSProperties}
              />
              {s.name}
            </span>
          ))}
          {legend.map((l) => (
            <span key={l.kind}>
              <i className="ui-column-chart__swatch" {...dataProps({ [l.kind]: 'true' })} />
              {l.words}
            </span>
          ))}
        </div>
      )}
      {axis && <Axis lines={lines} />}
      <ul className="ui-column-chart__plot" aria-label={label}>
        {marks.map((m) => {
          const mark = {
            className: 'ui-column-chart__column ui-tooltip-anchor',
            ...dataProps({
              now: m.now ? 'true' : undefined,
              ...(m.columns ? { group: 'true' } : stateOf(m)),
            }),
            'aria-label': m.words,
            tabIndex: m.key === stop ? 0 : -1,
            style: m.columns ? undefined : placeOf(m),
          };
          const inner = (
            <>
              {m.columns?.map((c, k) => (
                <i
                  key={k}
                  className="ui-column-chart__part"
                  data-category={hues[k]!.category}
                  {...dataProps(stateOf(c))}
                  style={{ '--_at': k, ...placeOf(c), ...hues[k]!.style } as CSSProperties}
                />
              ))}
              <Tooltip side={m.side}>{m.tip}</Tooltip>
            </>
          );
          return (
            <li key={m.key}>
              {onSelect ? (
                <button
                  type="button"
                  data-month={m.key}
                  aria-current={m.key === chosen ? 'true' : undefined}
                  onClick={(e) => press(m.key, e.currentTarget)}
                  {...mark}
                >
                  {inner}
                </button>
              ) : (
                <span role="img" {...mark}>
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="ui-column-chart__months" aria-hidden="true">
        {marks.map((m) => (
          <span
            key={m.key}
            {...dataProps({
              now: m.now ? 'true' : undefined,
              whole: m.whole ? 'true' : undefined,
              chosen: onSelect && m.key === chosen ? 'true' : undefined,
            })}
            style={{ '--_room': m.room } as CSSProperties}
          >
            {m.name}
            <i>{m.suffix}</i>
          </span>
        ))}
      </div>
      {periods.length > 0 && (
        <div className="ui-column-chart__periods" aria-hidden="true">
          {periods.map((p) => (
            <span key={p.x} style={{ '--_x': p.x, '--_room': p.room } as CSSProperties}>
              {p.words}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
