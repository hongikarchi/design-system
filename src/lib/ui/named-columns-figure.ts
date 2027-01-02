/* named-columns-figure.ts: the columns of a `column-chart` that are no months (월 화 수, 1~6시간): their names in up to two
   lines, in the order given, and the amounts over them. The registry and the React component draw from the same answers.
   No DOM. */
import {
  columnScale,
  fullAmount,
  KINDS,
  sharedScale,
  shortAmount,
  unknownWords,
  wideOf,
  type FigureScale,
  type tableFigure,
  type Unknown,
} from './figures';
import type { Category } from './react';

/** One thing of its own name; `null` where its amount is not known, with what is `known` of it and the `reason`. */
export interface NamedFigure extends Unknown {
  name: string;
  value: number | null;
  /** The one the title speaks of: its column is filled with ink. */
  mark?: boolean;
  /** The amount of the last period: a level mark at its height. */
  before?: number;
  /** What it has so far, of a time that still runs. */
  unfinished?: boolean;
  /** The category it is, by its number: its column takes the hue. The one with `mark` stays in ink. */
  category?: Category;
}

/** How wide words are drawn, in em, where that decides whether they have room: a Korean letter is 0.92 in every look. */
export const drawnWide = (words: string) =>
  wideOf(words) - 0.08 * (words.match(/[가-힣]/g)?.length ?? 0);
/** How wide words are at the least, in em, when they go on in a second line between two of their `pieces`. */
export const inTwoLines = (pieces: string[], wide = wideOf) =>
  Math.min(
    ...pieces.map((_, i) =>
      Math.max(
        ...[pieces.slice(0, i), pieces.slice(i)].map((line) =>
          wide(
            line
              .join('')
              .replaceAll(/[\u200b\u2060]/g, '')
              .trim(),
          ),
        ),
      ),
    ),
  );
const amountOf = (t: NamedFigure, unit: string) =>
  t.value === null
    ? unknownWords(t)
    : (t.unfinished ? `${KINDS.unfinished} ` : '') + fullAmount(t.value, unit);
const em = (wide: number[]) => Number((Math.max(0, ...wide) + 0.3).toFixed(2));

export function namedColumns(
  things: NamedFigure[],
  scale: Partial<FigureScale> & { axis?: boolean } = {},
  unit = '',
  beforeLabel = '지난달',
) {
  const own = sharedScale(things);
  const {
    zero,
    lines,
    columnOf,
    y: atOf,
  } = columnScale(scale.min ?? own.min, scale.max ?? own.max, scale.axis);
  const n = things.length;
  const marked = things.findIndex((t) => t.mark);
  const values = things.map((t) => t.value);
  /* the amounts that stay where not all have room: of those marked, else the greatest */
  const greatest = values.indexOf(Math.max(...values.filter((v) => v !== null)));
  /* with a mark of the last period no amount stands in the plot, where it would read as the amount of the mark */
  const last = things.some((t) => t.before !== undefined);
  const columns = things.map((t, i) => {
    const said = amountOf(t, unit);
    const was = t.before === undefined ? [] : [`${beforeLabel} ${fullAmount(t.before, unit)}`];
    const amount = t.value === null || scale.axis ? undefined : shortAmount(t.value);
    const known = t.value === null ? t.known : undefined;
    return {
      name: t.name,
      /* a span of amounts or hours goes on after its sign: 1~ 6시간 */
      pieces: t.name.replaceAll('~', '\u2060~\u200b'),
      mark: !!t.mark,
      category: t.category === undefined ? undefined : String(t.category),
      ...columnOf(t.value),
      kind: t.value !== null && t.unfinished ? ('unfinished' as const) : undefined,
      unknown: t.value === null,
      known: t.before === undefined ? known : undefined,
      before: t.before === undefined ? undefined : atOf(t.before),
      amount: last ? undefined : amount,
      /* under the plot, over the name */
      foot: last ? (amount ?? (t.before === undefined ? undefined : known)) : undefined,
      kept: marked < 0 ? i === greatest : !!t.mark,
      words: [`${t.name} ${said}`, ...was].join(', '),
      tip: [t.name, said, ...was].join('\n'),
      x: Number((((i + 0.5) / n) * 100).toFixed(2)),
      /* where not all names have room every other one from the marked one is left out, then three of four */
      room: i === Math.max(0, marked) ? 64 : (Math.max(0, marked) - i) & (i - Math.max(0, marked)),
      side: n > 4 && i < 2 ? 'right' : n > 4 && i > n - 3 ? 'left' : 'top',
      stop: i === Math.max(0, marked),
    } as const;
  });
  return {
    zero,
    lines,
    columns,
    feet: columns.some((c) => c.foot),
    /* what stands over the chart: the mark of the last period, and a column that still runs */
    legend: [
      ...(last ? [{ kind: 'before' as const, words: beforeLabel }] : []),
      ...(columns.some((c) => c.kind)
        ? [{ kind: 'unfinished' as const, words: KINDS.unfinished }]
        : []),
    ],
    /* how wide the names and the amounts are at most, in em */
    vars: {
      '--_name': `${em(columns.map((c) => inTwoLines(c.pieces.split(/(?<=[ \u200b])/))))}em`,
      '--_amount': `${em(columns.map((c) => (c.unknown ? 0 : wideOf(c.amount ?? c.foot ?? ''))))}em`,
      ...(things.some((t) => t.value === null && t.known) && {
        '--_known': `${em(things.map((t) => (t.value === null && t.known ? inTwoLines(t.known.split(/(?<= )/)) : 0)))}em`,
      }),
    },
  };
}

/** Every thing with its amount in full, and that of the last period where one is given. */
export function namedTable(
  things: NamedFigure[],
  unit = '',
  beforeLabel = '지난달',
): ReturnType<typeof tableFigure> {
  const before = things.some((t) => t.before !== undefined);
  return {
    heads: ['이름', '값', ...(before ? [beforeLabel] : [])],
    rows: things.map((t) => ({
      name: t.name,
      cells: [
        { words: amountOf(t, unit), long: t.value === null && !!t.reason },
        ...(before
          ? [{ words: t.before === undefined ? '' : fullAmount(t.before, unit), long: false }]
          : []),
      ],
    })),
  };
}
