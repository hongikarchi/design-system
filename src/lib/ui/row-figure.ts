/* row-figure.ts: where the dots of `dot-rows` stand on their one scale, and what they say. The registry and the React
   component draw from the same answers. Places are in percent of the scale. No DOM. */
import { places, sideOf } from './dot-figure';
import {
  axisLines,
  axisWords,
  fullAmount,
  unknownWords,
  type FigureScale,
  type tableFigure,
  type Unknown,
} from './figures';
import type { Category } from './react';

/** One thing and its amount; `null` where it is not known, with what is `known` of it and the `reason`. */
export interface PlacedThing extends Unknown {
  name: string;
  value: number | null;
  /** Only the least it can be is known: an arrow on from its dot, and said as 이상. */
  atLeast?: boolean;
  /** The one or two the title speaks of; the others turn grey. */
  mark?: boolean;
  /** The category it is, by its number: its dot takes the hue. */
  category?: Category;
}
export interface RowsGiven extends Partial<FigureScale> {
  things: PlacedThing[];
  unit?: string;
  /** The amount to reach, and the average of them all: a line each through every row. */
  target?: number;
  average?: number;
}

const amountOf = (t: PlacedThing, unit: string) =>
  t.value === null ? unknownWords(t) : fullAmount(t.value, unit) + (t.atLeast ? ' 이상' : '');

/** The lines between two ends that are given (0, 25, 50, 75, 100): whole round steps, or none where there are no such. */
function linesBetween(low: number, high: number): number[] | undefined {
  for (const n of [4, 5, 3, 2]) {
    const step = (high - low) / n;
    if (step >= 1 && /^(1|2|25|5)0*$/.test(String(step)))
      return Array.from({ length: n + 1 }, (_, i) => low + i * step);
  }
}

export function rowFigure({ things, unit = '', target, average, min = 0, max }: RowsGiven) {
  const marks = [
    { kind: 'target' as const, name: '목표', same: '목표와', value: target },
    { kind: 'average' as const, name: '평균', same: '평균과', value: average },
  ].filter((m): m is typeof m & { value: number } => m.value !== undefined);
  const known = things.flatMap((t) => (t.value === null ? [] : [t.value]));
  const all = [min, max ?? min, ...known, ...marks.map((m) => m.value)];
  const given = min === Math.min(...all) && max === Math.max(...all);
  const lines = (given && linesBetween(min, max)) || axisLines(all);
  const [low, high] = [lines[0]!, lines.at(-1)!];
  const x = (v: number) => places(((v - low) / (high - low)) * 100);
  const against = (value: number, mark: (typeof marks)[number]) => {
    const by = Number((value - mark.value).toPrecision(12));
    return by
      ? `${mark.name}보다 ${fullAmount(Math.abs(by), unit)} ${by > 0 ? '많음' : '적음'}`
      : `${mark.same} 같음`;
  };
  const marking = things.some((t) => t.mark);
  const stop = Math.max(
    0,
    things.findIndex((t) => t.mark),
  );
  return {
    lines: lines.map((v) => ({ x: x(v), words: axisWords(lines).line(v), zero: !v && low < 0 })),
    marks: marks.map(({ kind, name, value }) => ({
      kind,
      x: x(value),
      words: `${name} ${fullAmount(value, unit)}`,
    })),
    rows: things.map((t, i) => {
      const amount = amountOf(t, unit);
      /* how far more than the least it is over or under a line is not known */
      const beside = t.value === null || t.atLeast ? [] : marks.map((m) => against(t.value!, m));
      const at = t.value === null ? undefined : x(t.value);
      return {
        name: t.name,
        amount,
        at,
        side: sideOf(at ?? 0),
        atLeast: !!t.atLeast && at !== undefined,
        mark: !!t.mark,
        faded: marking && !t.mark,
        category: t.category === undefined ? undefined : String(t.category),
        stop: i === stop,
        said: [`${t.name} ${amount}`, ...beside],
      };
    }),
  };
}

/** The same amounts as a table; what they are held against are its last rows. */
export function rowTable(given: RowsGiven): ReturnType<typeof tableFigure> {
  const { things, unit = '', target, average } = given;
  const last = (name: string, value?: number) =>
    value === undefined ? [] : [{ name, cells: [{ words: fullAmount(value, unit), long: false }] }];
  return {
    heads: ['이름', '값'],
    rows: [
      ...things.map((t) => ({
        name: t.name,
        cells: [{ words: amountOf(t, unit), long: t.value === null && !!t.reason }],
      })),
      ...last('목표', target),
      ...last('평균', average),
    ],
  };
}
