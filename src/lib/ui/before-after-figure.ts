/* before-after-figure.ts: where the dots of `before-after` stand, the average of each side, and what they say. The registry
   and the React component draw from the same answers. Places are in percent: `t` along the times of a side, `v` along the
   amounts. No DOM. */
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
  fullAmount,
  shortAmount,
  unknownWords,
  type tableFigure,
  type Unknown,
} from './figures';

/** One time: what it is called (10.3), and its amount; `null` where it is not known, with what is `known` of it and the `reason`. */
export interface SingleTime extends Unknown {
  name: string;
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
  /** What the times are counted in (번, 일). */
  counted?: string;
}

/** An average of fewer says on how many it stands. */
const FEW = 5;

export function beforeAfterFigure(given: BeforeAfterGiven) {
  const { before, after, unit = '', even, counted = '번' } = given;
  const valuesOf = (side: TimesSide) =>
    side.times.flatMap((t) => (t.value === null ? [] : [t.value]));
  const all = [...valuesOf(before), ...valuesOf(after)];
  const lines = axisLines(even ? [...all, even.value] : all);
  const v = (value: number) => places(((value - lines[0]!) / (lines.at(-1)! - lines[0]!)) * 100);
  /* both sides in the same measure, or the eye counts wrongly */
  const many = [before, after].some((side) => valuesOf(side).length > MANY);

  const sideFigure = (side: TimesSide, kind: 'before' | 'after') => {
    const known = side.times.flatMap(({ name, value }, i) =>
      value === null
        ? []
        : [{ name, value, t: places(((i + 0.5) / side.times.length) * 100), v: v(value) }],
    );
    const groups = many ? tens(known, (d) => [d.t, d.v]) : known.map((d) => [d]);
    const mean = (values: number[]) => places(values.reduce((a, b) => a + b, 0) / values.length);
    const dots = groups
      .map((group) => {
        const name = group.length > 1 ? `${group.length}${counted}` : group[0]!.name;
        const amount = range(
          group.map((d) => d.value),
          unit,
        );
        return {
          key: group[0]!.name,
          t: mean(group.map((d) => d.t)),
          v: mean(group.map((d) => d.v)),
          size: sizeOf(group.length, many),
          words: `${side.name}, ${name}, ${amount}`,
          tip: [name, amount].join('\n'),
        };
      })
      .sort((a, b) => a.t - b.t || a.v - b.v);
    const moved = apart(dots.map((d) => ({ x: d.t, y: d.v })));
    const middle = known.length ? average(known.map((d) => d.value)) : undefined;
    return {
      kind,
      name: side.name,
      slots: side.times.length,
      average:
        middle === undefined
          ? undefined
          : {
              v: v(middle),
              few: known.length < FEW,
              words: known.length < FEW ? `${known.length}${counted}의 평균` : '평균',
              amount: fullAmount(middle, unit),
            },
      dots: dots.map((d, i) => ({
        ...d,
        ...moved[i]!,
        /* across the whole chart, where both sides stand beside each other */
        side: sideOf(d.t / 2 + (kind === 'after' ? 50 : 0)),
      })),
    };
  };
  const sides = [sideFigure(before, 'before'), sideFigure(after, 'after')];
  const first = sides.findIndex((s) => s.dots.length);
  return {
    lines: lines.map((n) => ({ v: v(n), words: shortAmount(n, lines[1]! - lines[0]!) })),
    even: even && { v: v(even.value), words: `${even.words} ${fullAmount(even.value, unit)}` },
    sides: sides.map((s, k) => ({
      ...s,
      dots: s.dots.map((d, i) => ({ ...d, stop: k === first && i === 0 })),
    })),
    sizes: sizeWords(
      sides.flatMap((s) => s.dots),
      counted,
    ),
    missing: leftOut(
      [...before.times, ...after.times].filter((t) => t.value === null),
      counted,
    ),
  };
}

/** Every time as a table, and the two averages at its foot. */
export function beforeAfterTable(given: BeforeAfterGiven): ReturnType<typeof tableFigure> {
  const { before, after, unit = '' } = given;
  const figure = beforeAfterFigure(given);
  const rows = [before, after].flatMap((side) =>
    side.times.map((t) => ({
      name: t.name,
      cells: [
        { words: side.name, long: false },
        t.value === null
          ? { words: unknownWords(t), long: !!t.reason }
          : { words: fullAmount(t.value, unit), long: false },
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
