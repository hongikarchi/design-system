import { useLayoutEffect, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { stackFigure, stackTable, type StackPart } from '../../lib/ui/stack-figure';
import { noteFigure, placeNotes, type TimeNote } from '../../lib/ui/time-notes';
import { NoteList, NoteMarks } from '../line-chart/TimeNotes';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 쌓은 면 그래프 (Stacked areas): how a whole and the share of each of its parts changed over time, two to six parts.
    The line on top is the whole. The names stand at the right, each at its own layer; in a narrow place they are a legend
    over the chart. Each time says the whole and all its parts on hover, on focus and on a tap; the arrow keys go through
    the times. Amounts that are not parts of one whole are lines, not areas: one `line-chart` each.
    Registry: `stacked-areas` in src/lib/ui/topics/charts.ts. */
export interface StackedAreasProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** What the whole is, for a screen reader (달마다 판 것). */
  label: string;
  /** The parts, each with its `name` and its `points`: `month` is `YYYY-MM`, or `YYYY-MM-DD` for days; `value` null
      where it is not known, with what is `known` of it and the `reason`. Such a time is a gap in all layers. `name` is what the
      axis calls a time (37주); `atLeast`, that only the least an amount can be is known. Colour and
      pattern go by this order, or the colour by the part's `category`. */
  parts: StackPart[];
  /** After the amount in full (원, ㎡). */
  unit?: string;
  /** `steady`: the part that moves least at the foot, the one that moves most at the top. `given`: the first part at the
      foot, the last at the top. */
  order?: 'steady' | 'given';
  /** At most so many layers, 2 to 6: past it the smallest parts are one layer, 그 밖 N개. */
  limit?: number;
  /** `under`: the names and their shares are a list under the chart at any width, for long names; they stand beside their
      layers when left out. */
  names?: 'beside' | 'under';
  /** What was done and when (새 메뉴): an upright line at its time with a number, and its words beside the number or,
      where they do not fit, in a list under the chart; the number says them too, on hover, on focus and on a tap. */
  marks?: TimeNote[];
  /** `page`: the page lists the marks itself, so the list under the chart is for a screen reader only. Give each mark the
      `number` it has in that list. */
  notes?: 'chart' | 'page';
  /** `plain`: no patterns, the parts are told by colour alone; the theme value `--figure-pattern: 0` says so for a whole
      product. High contrast keeps them. */
  fill?: 'pattern' | 'plain';
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** `table`: the same figures as a table, every part and the whole in full. */
  view?: 'chart' | 'table';
}

const styleOf = (vars: Record<string, number | string>) => vars as CSSProperties;

export function StackedAreas({ view = 'chart', ...props }: StackedAreasProps) {
  if (view === 'chart') return <Areas {...props} />;
  const {
    label,
    parts,
    unit,
    order: _o,
    limit: _l,
    names: _s,
    marks,
    notes: _n,
    fill: _f,
    height,
    className,
    ...rest
  } = props;
  return (
    <div
      className={cx('ui-stacked-areas ui-line-chart', className)}
      {...dataProps({ height: height === 'fill' ? height : undefined, view })}
      {...rest}
    >
      <FigureTable label={label} {...stackTable({ parts, unit }, marks)} />
    </div>
  );
}

function Areas({
  label,
  parts,
  unit,
  order,
  limit,
  names: placed,
  marks: given = [],
  notes: listed,
  fill,
  height,
  className,
  style,
  onKeyDown,
  ...rest
}: Omit<StackedAreasProps, 'view'>) {
  const figure = stackFigure({ parts, unit, order, limit });
  const { lines, areas, seams, whole, marks, gaps, periods, room, names } = figure;
  const notes = noteFigure(
    given,
    marks.map((m) => m.key),
  );
  const root = useOneStop();
  useLayoutEffect(() => placeNotes(root.current!));
  return (
    <div
      ref={root}
      className={cx('ui-stacked-areas ui-line-chart', className)}
      {...dataProps({
        height: height === 'fill' ? height : undefined,
        fill: fill === 'plain' ? fill : undefined,
        names: placed === 'under' ? placed : undefined,
        marks: notes.length ? 'true' : undefined,
        notes: listed === 'page' ? listed : undefined,
      })}
      style={{ ...styleOf({ '--_n': marks.length, '--_k': notes.length }), ...style }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <ul className="ui-stacked-areas__names" aria-hidden="true">
        {names.map((n) => (
          <li key={n.key} style={styleOf({ '--_place': n.place })}>
            {n.category && (
              <i
                className="ui-stacked-areas__swatch"
                data-category={n.category}
                style={n.style as CSSProperties}
              />
            )}
            {n.name} <b>{n.words}</b>
          </li>
        ))}
      </ul>
      <div className="ui-line-chart__axis" aria-hidden="true">
        {lines.map((l) => (
          <span key={l.y} style={styleOf({ '--_y': l.y })}>
            {l.words}
          </span>
        ))}
      </div>
      <div className="ui-line-chart__plot">
        {lines.map((l) => (
          <i key={l.y} className="ui-line-chart__rule" style={styleOf({ '--_y': l.y })} />
        ))}
        {areas.map((a) => (
          <i
            key={a.key}
            className="ui-stacked-areas__area"
            data-category={a.category}
            style={{ clipPath: `polygon(${a.shape})`, ...a.style }}
          />
        ))}
        <svg
          className="ui-line-chart__line"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className="ui-stacked-areas__seam" d={seams} />
          <path className="ui-stacked-areas__edge" d={seams} />
          <path d={whole} />
        </svg>
        {gaps.map((g) => (
          <span
            key={g.from}
            className="ui-stacked-areas__gap"
            aria-hidden="true"
            style={styleOf({ '--_from': g.from, '--_to': g.to })}
          >
            <span>{g.words}</span>
          </span>
        ))}
        <NoteMarks notes={notes} />
        <ul aria-label={label}>
          {marks.map((m) => (
            <li key={m.key}>
              <span
                className="ui-line-chart__dot ui-tooltip-anchor"
                {...dataProps({
                  now: m.now ? 'true' : undefined,
                  unknown: m.unknown ? 'true' : undefined,
                  least: m.atLeast ? 'true' : undefined,
                })}
                role="img"
                aria-label={m.words}
                tabIndex={m.stop ? 0 : -1}
                style={styleOf({ '--_y': m.y, '--_x': m.x })}
              >
                <Tooltip side={m.side}>{m.tip}</Tooltip>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="ui-stacked-areas__leads" aria-hidden="true">
        {names.map((n) => (
          <i key={n.key} style={styleOf({ '--_y': n.y, '--_place': n.place })} />
        ))}
      </div>
      <div
        className="ui-line-chart__months"
        aria-hidden="true"
        {...dataProps({ named: room ? 'true' : undefined })}
        style={room ? styleOf({ '--_short': `${room}em` }) : undefined}
      >
        {marks.map((m) => (
          <span
            key={m.key}
            {...dataProps({
              now: m.now ? 'true' : undefined,
              whole: m.whole ? 'true' : undefined,
            })}
            style={styleOf({ '--_x': m.x, '--_room': m.room })}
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
