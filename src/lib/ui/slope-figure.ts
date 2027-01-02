/* slope-figure.ts: where the lines of a `slope-chart` begin and end, and what stands beside their ends. The registry and the
   React component draw from the same answers. Places are in percent of the height. No DOM. */
import { leftOut, places } from './dot-figure';
import { fullAmount, shortAmount, unknownWords, type tableFigure, type Unknown } from './figures';
import { spread } from './time-notes';

/** One thing at two times; `null` where an amount is not known, with what is `known` of it and the `reason`. */
export interface SlopeThing extends Unknown {
  name: string;
  before: number | null;
  after: number | null;
  /** One or two that the title speaks of: strong, where the others are grey. */
  mark?: boolean;
  /** What is said of its difference in place of 12,000원 늘어남, where the two are not one time and a later one: 예상보다
      12,000원 적음. */
  change?: string;
}
export interface SlopeGiven {
  things: SlopeThing[];
  /** What the two times are called (9월, 10월). */
  times: [string, string];
  unit?: string;
  /** What the things are counted in (곳, 명). */
  counted?: string;
  /** The scale begins at zero, with a line there: for how large the amounts are, not only which way they went. */
  zero?: boolean;
}

const changeWords = ({ before, after, change }: SlopeThing, unit: string) => {
  if (change || before === null || after === null) return change || '–';
  if (before === after) return '그대로';
  const by = fullAmount(Number(Math.abs(after - before).toPrecision(12)), unit);
  return `${by} ${after > before ? '늘어남' : '줄어듦'}`;
};

export function slopeFigure({ things, times, unit = '', counted = '개', zero }: SlopeGiven) {
  const known = things.filter(
    (t): t is SlopeThing & { before: number; after: number } =>
      t.before !== null && t.after !== null,
  );
  const all = [...known.flatMap((t) => [t.before, t.after]), ...(zero ? [0] : [])];
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const y = (v: number) =>
    places(high === low ? (zero ? 100 : 50) : ((high - v) / (high - low)) * 100);
  const marking = known.some((t) => t.mark);
  const lines = known
    .map((t) => ({
      key: t.name,
      mark: !!t.mark,
      faded: marking && !t.mark,
      from: y(t.before),
      to: y(t.after),
      words: `${t.name}, ${times[0]} ${fullAmount(t.before, unit)}, ${times[1]} ${fullAmount(t.after, unit)}, ${changeWords(t, unit)}`,
      tip: [
        t.name,
        `${times[0]} ${fullAmount(t.before, unit)}`,
        `${times[1]} ${fullAmount(t.after, unit)}`,
        changeWords(t, unit),
      ].join('\n'),
    }))
    .sort((a, b) => a.to - b.to);
  const stop = Math.max(
    0,
    lines.findIndex((l) => l.mark),
  );
  const ends = (time: 'before' | 'after') => {
    const sorted = [...known].sort((a, b) => b[time] - a[time]);
    const places = spread(sorted.map((t) => y(t[time])));
    return sorted.map((t, i) => ({
      key: t.name,
      name: t.name,
      words: shortAmount(t[time]),
      faded: marking && !t.mark,
      mark: !!t.mark,
      y: y(t[time]),
      place: places[i]!,
    }));
  };
  return {
    lines: lines.map((l, i) => ({ ...l, stop: i === stop })),
    zero: zero && known.length ? y(0) : undefined,
    before: ends('before'),
    after: ends('after'),
    missing: leftOut(
      things.filter((t) => t.before === null || t.after === null),
      counted,
    ),
  };
}

/** The same amounts as a table, with what has changed. */
export function slopeTable({
  things,
  times,
  unit = '',
}: SlopeGiven): ReturnType<typeof tableFigure> {
  const cell = (v: number | null, t: SlopeThing) =>
    v === null
      ? { words: unknownWords(t), long: !!t.reason }
      : { words: fullAmount(v, unit), long: false };
  return {
    heads: ['이름', ...times, '달라진 만큼'],
    rows: things.map((t) => ({
      name: t.name,
      cells: [cell(t.before, t), cell(t.after, t), { words: changeWords(t, unit), long: false }],
    })),
  };
}
