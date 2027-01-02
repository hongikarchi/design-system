/* before-after-figure.ts: where the dots of `before-after` stand, the average of each side, and what they say. The registry
   and the React component draw from the same answers. Places are in percent: `t` along the times of a side, `v` along the
   amounts. Where every time has its date, both sides are one stretch of time and a dot stands at its day. No DOM. */
import {
  apart,
  average,
  leftOut,
  MANY,
  places,
  range,
  sideOf,
  sizeOf,
  sizeWords,
  tens,
} from './dot-figure';
import {
  axisLines,
  axisWords,
  fullAmount,
  unknownWords,
  type tableFigure,
  type Unknown,
} from './figures';

/** One time: what it is called (10.3), and its amount; `null` where it is not known, with what is `known` of it and the `reason`. */
export interface SingleTime extends Unknown {
  name: string;
  /** Its day (2026-10-03). With one on every time the chart runs along the days, and the side after begins at its first. */
  date?: string;
  value: number | null;
}
/** The times on one side of the day of the change, in order. */
export interface TimesSide {
  name: string;
  times: SingleTime[];
}
export interface BeforeAfterGiven {
  before: TimesSide;
  after: TimesSide;
  unit?: string;
  /** Where nothing is won or lost (본전): a line across both sides with its words. */
  even?: { value: number; words: string };
  /** A limit and what the amounts `under` or `over` it are (손해): that part of the chart is shaded. */
  zone?:
    | { under: number; over?: undefined; words: string }
    | { over: number; under?: undefined; words: string };
  /** What the times are counted in (번, 일). */
  counted?: string;
}

export const dayOf = (date: string) => Date.parse(date) / 864e5;
/** How the days between two of them are written: 4.11, or over more than one year 26.4.11. */
export const dayWords = (first: string, last: string) => (date: string) => {
  const [year, ...rest] = date.split('-').map(Number);
  return (first.slice(0, 4) === last.slice(0, 4) ? rest : [year! % 100, ...rest]).join('.');
};
/** The days of both sides, from the first day to the day after the last, parted where the side after begins. */
function daysOf(before: TimesSide, after: TimesSide) {
  const dates = [before, after].map((side) => side.times.map((t) => t.date));
  if (dates.some((d) => !d.length || d.some((date) => !date))) return undefined;
  const [first, turn] = dates.map((d) => (d as string[]).sort()[0]!) as [string, string];
  const last = (dates.flat() as string[]).sort().at(-1)!;
  const [from, mid, end] = [dayOf(first), dayOf(turn), dayOf(last) + 1];
  if (from >= mid) return undefined;
  const words = dayWords(first, last);
  const at = places(((mid - from) / (end - from)) * 100);
  return {
    before: mid - from,
    after: end - mid,
    /* where a part is over, in percent of its own side */
    place: (date: string, kind: 'before' | 'after') =>
      places(
        ((dayOf(date) + 0.5 - (kind === 'before' ? from : mid)) /
          (kind === 'before' ? mid - from : end - mid)) *
          100,
      ),
    at,
    /* the first and the last day, unless the day of the change stands there */
    ticks: [
      ...(at > 25 ? [{ at: 0, end: 'first', words: words(first) }] : []),
      { at, end: '', words: words(turn) },
      ...(at < 75 && last !== turn ? [{ at: 100, end: 'last', words: words(last) }] : []),
    ],
  };
}

const within = (zone: BeforeAfterGiven['zone']) => (value: number) =>
  !!zone && (zone.under === undefined ? value > zone.over! : value < zone.under);

/** An average of fewer says on how many it stands. */
const FEW = 5;
/** An average as it is said and drawn: on how many it stands where they are few, and there its line is broken. */
export function averageOf(values: number[], unit: string, counted: string) {
  if (!values.length) return undefined;
  const middle = average(values);
  const few = values.length < FEW;
  return {
    middle,
    few,
    words: few ? `${values.length}${counted}의 평균` : '평균',
    amount: fullAmount(middle, unit),
  };
}

export function beforeAfterFigure(given: BeforeAfterGiven) {
  const { before, after, unit = '', even, zone, counted = '번' } = given;
  const days = daysOf(before, after);
  const valuesOf = (side: TimesSide) =>
    side.times.flatMap((t) => (t.value === null ? [] : [t.value]));
  const all = [...valuesOf(before), ...valuesOf(after)];
  const limit = zone?.under ?? zone?.over;
  const marked = [...all, ...(even ? [even.value] : []), ...(limit === undefined ? [] : [limit])];
  /* some of the zone is always there to be seen */
  const room = (Math.max(...marked) - Math.min(...marked) || Math.abs(limit ?? 0) || 1) / 20;
  const lines = axisLines(
    limit === undefined ? marked : [...marked, limit + (zone!.under === undefined ? room : -room)],
  );
  const v = (value: number) => places(((value - lines[0]!) / (lines.at(-1)! - lines[0]!)) * 100);
  /* both sides in the same measure, or the eye counts wrongly */
  const many = [before, after].some((side) => valuesOf(side).length > MANY);

  const inZone = within(zone);

  const sideFigure = (side: TimesSide, kind: 'before' | 'after') => {
    const known = side.times.flatMap(({ name, value, date }, i) =>
      value === null
        ? []
        : [
            {
              name,
              value,
              t: days ? days.place(date!, kind) : places(((i + 0.5) / side.times.length) * 100),
              v: v(value),
            },
          ],
    );
    /* tens never reach over the limit: a dot says on which side of it all of its times are */
    const groups = many
      ? [false, true].flatMap((inside) =>
          tens(
            known.filter((d) => inZone(d.value) === inside),
            (d) => [d.t, d.v],
          ),
        )
      : known.map((d) => [d]);
    const mean = (values: number[]) => places(values.reduce((a, b) => a + b, 0) / values.length);
    const dots = groups
      .map((group) => {
        const name = group.length > 1 ? `${group.length}${counted}` : group[0]!.name;
        const amount = range(
          group.map((d) => d.value),
          unit,
        );
        const said = inZone(group[0]!.value) ? [zone!.words] : [];
        return {
          key: group[0]!.name,
          t: mean(group.map((d) => d.t)),
          v: mean(group.map((d) => d.v)),
          size: sizeOf(group.length, many),
          words: [side.name, name, amount, ...said].join(', '),
          tip: [name, amount, ...said].join('\n'),
        };
      })
      .sort((a, b) => a.t - b.t || a.v - b.v);
    const moved = apart(dots.map((d) => ({ x: d.t, y: d.v })));
    const mid = averageOf(
      known.map((d) => d.value),
      unit,
      counted,
    );
    return {
      kind,
      name: side.name,
      slots: side.times.length,
      average: mid && { ...mid, v: v(mid.middle) },
      dots: dots.map((d, i) => ({
        ...d,
        ...moved[i]!,
        /* across the whole chart, where both sides stand beside each other */
        side: sideOf(
          days
            ? kind === 'before'
              ? (d.t * days.at) / 100
              : days.at + (d.t * (100 - days.at)) / 100
            : d.t / 2 + (kind === 'after' ? 50 : 0),
        ),
      })),
    };
  };
  const sides = [sideFigure(before, 'before'), sideFigure(after, 'after')];
  const first = sides.findIndex((s) => s.dots.length);
  return {
    lines: lines.map((n) => ({ v: v(n), words: axisWords(lines).line(n) })),
    even: even && { v: v(even.value), words: `${even.words} ${fullAmount(even.value, unit)}` },
    /* along the days: how many each side takes, and the days that are named */
    days: days && {
      columns: { '--_before': `${days.before}fr`, '--_after': `${days.after}fr` },
      ticks: days.ticks,
    },
    zone:
      limit === undefined
        ? undefined
        : zone!.under === undefined
          ? { from: v(limit), to: 100 }
          : { from: 0, to: v(limit) },
    sides: sides.map((s, k) => ({
      ...s,
      dots: s.dots.map((d, i) => ({ ...d, stop: k === first && i === 0 })),
    })),
    sizes: [
      ...sizeWords(
        sides.flatMap((s) => s.dots),
        counted,
      ),
      ...(zone
        ? [
            {
              size: 'zone',
              words: `${fullAmount(limit!, unit)} ${zone.under === undefined ? '넘음' : '아래'}: ${zone.words}`,
            },
          ]
        : []),
    ],
    missing: leftOut(
      [...before.times, ...after.times].filter((t) => t.value === null),
      counted,
    ),
  };
}

/** Every time as a table, and the two averages at its foot. */
export function beforeAfterTable(given: BeforeAfterGiven): ReturnType<typeof tableFigure> {
  const { before, after, unit = '', zone } = given;
  const inZone = within(zone);
  const figure = beforeAfterFigure(given);
  const rows = [before, after].flatMap((side) =>
    side.times.map((t) => ({
      name: t.name,
      cells: [
        { words: side.name, long: false },
        t.value === null
          ? { words: unknownWords(t), long: !!t.reason }
          : {
              words: fullAmount(t.value, unit) + (inZone(t.value) ? ` (${zone!.words})` : ''),
              long: false,
            },
      ],
    })),
  );
  const means = figure.sides.flatMap((s) =>
    s.average
      ? [
          {
            name: `${s.name} ${s.average.words}`,
            cells: [
              { words: s.name, long: false },
              { words: s.average.amount, long: false },
            ],
          },
        ]
      : [],
  );
  return { heads: ['때', '앞뒤', '값'], rows: [...rows, ...means] };
}
