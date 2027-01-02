/* waterfall-figure.ts: where the columns of a `waterfall-chart` stand and what they say. The rest is worked out here from
   the whole and the steps, never given. The registry and the React component draw from the same answers. Places are in
   percent of the plot. No DOM. */
import {
  fullAmount,
  shortAmount,
  unknownNote,
  wideOf,
  type FigureScale,
  type Unknown,
} from './figures';
import { inTwoLines } from './named-columns-figure';
import { widthOf } from './swing-figure';

/** One thing that comes off the whole, or adds to it. */
export interface WaterfallStep extends Unknown {
  name: string;
  /** Under zero for what is taken off, over it for what is added; null where it is not known, with what is
      `known` of it (10만원쯤) and the `reason` (고지서가 아직 안 옴). */
  value: number | null;
}
export interface WaterfallGiven extends Partial<FigureScale> {
  /** What it begins with (들어온 돈). */
  whole: { name: string; value: number };
  steps: WaterfallStep[];
  /** What the rest is called (남는 돈); its amount is the sum. */
  rest?: string;
  /** After the amount in full (원, 만원). */
  unit?: string;
}

const tidy = (n: number) => Number(n.toPrecision(12)) || 0; // no 0.30000000000000004, no -0

export function waterfallFigure(given: WaterfallGiven) {
  const { whole, steps, rest = '남는 돈', unit = '' } = given;
  const levels = [0, whole.value];
  for (const s of steps) levels.push(tidy(levels.at(-1)! + (s.value ?? 0)));
  const left = levels.at(-1)!;
  const [min, max] = [Math.min(given.min ?? 0, ...levels), Math.max(given.max ?? 0, ...levels)];
  const size = max - min || 1;
  const y = (v: number) => tidy(((max - v) / size) * 100);
  const without = steps.filter((s) => s.value === null).map((s) => s.name);

  const columnOf = (
    kind: 'whole' | 'step' | 'rest',
    name: string,
    value: number | null,
    [from, to]: [number, number],
    note?: string,
    known?: string,
  ) => {
    const plus = kind === 'step' && value !== null && value > 0 ? '+' : '';
    const amount = value === null ? (known ? '' : '모름') : plus + fullAmount(value, unit);
    const full = [amount, note].filter(Boolean).join(', '); // what is known begins the note
    const high = Math.max(from, to);
    return {
      kind,
      name,
      note,
      /** Stands in the place of the amount, in short; its whole is in `said`. */
      words: value === null ? '–' : plus + shortAmount(value),
      said: `${name} ${full}`,
      cell: { words: full, long: !!note },
      falls: (value ?? 0) < 0,
      /** Nothing to draw: not known, or zero. */
      empty: !value,
      /** The amount stands under it: over it is the line at zero. */
      under: high <= 0 && Math.min(from, to) < 0,
      top: y(high),
      run: tidy((Math.abs(to - from) / size) * 100),
      /** The level it takes over from the one before, and the one it hands on. */
      from: kind === 'whole' ? undefined : y(kind === 'rest' ? to : from),
      to: kind === 'rest' ? undefined : y(to),
    };
  };
  const columns = [
    columnOf('whole', whole.name, whole.value, [0, whole.value]),
    ...steps.map(
      (s, i) =>
      columnOf('step', s.name, s.value, [levels[i + 1]!, levels[i + 2]!], s.value === null ? unknownNote(s) || undefined : undefined, s.known), // prettier-ignore
    ),
    columnOf('rest', rest, left, [0, left], without.length ? `${without.join(', ')} 없이 셈` : undefined), // prettier-ignore
  ];
  const amounts = columns.map((c) => widthOf(c.words));
  const widest = (wide: number[]) => Number(Math.max(...wide).toFixed(2));
  return {
    /* in letters, how wide the names, in two lines, and the amounts are at most: as long as a column has that room it stands */
    vars: {
      '--_name': widest(
        columns.flatMap((c) => [
          inTwoLines(c.name.split(/(?<= )/)),
          ...(c.note ?? '').split(' ').map(wideOf),
        ]),
      ),
      '--_amount': widest(amounts.map((w, i) => (w + (amounts[i + 1] ?? w)) / 2)),
    },
    zero: y(0),
    hangs: columns.some((c) => c.under),
    columns,
    table: {
      heads: ['이름', '값'],
      rows: columns.map((c) => ({ name: c.name, cells: [c.cell] })),
    },
  };
}
