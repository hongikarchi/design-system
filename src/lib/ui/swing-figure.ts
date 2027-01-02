/* swing-figure.ts: the rows of `swing-bars`, the one that changes the result the most first, and how far each bar runs
   from the line in the middle. The registry and the React component draw from the same answers. No DOM. */
import { fullAmount, shortAmount } from './figures';

/** One thing that could be changed, and what the result gains or loses by it. */
export interface SwingRow {
  name: string;
  /** By how much it is changed (2,500원 올림). */
  note?: string;
  /** What the result changes by when it is done; null where it is not known, left out where it cannot be done. */
  value?: number | null;
  /** What it changes by when it goes the other way; null where it is not known, left out where it cannot, or where
      nobody asks. A side left out is not drawn and is no stop of the keys; an amount of 0 is one. */
  opposite?: number | null;
  /** What is known of the one that is null (10만원 미만): said in its place as it is. */
  known?: string;
}
export interface SwingGiven {
  rows: SwingRow[];
  /** The words over the two sides, left and right. */
  sides?: [string, string];
  /** After the amount in full (원, 만원). */
  unit?: string;
  /** The longest amount of the scale it shares with others, whichever way it goes. */
  max?: number;
  /** Every amount beside a bar with up to one decimal (12.3만), where whole numbers say too little. */
  digits?: 1;
}

const plus = (v: number) => (v > 0 ? '+' : '');
const far = (r: SwingRow) => Math.max(Math.abs(r.value ?? 0), Math.abs(r.opposite ?? 0));
/** About how wide words are, in em: the bars leave as much free at their ends. */
export const widthOf = (words: string) =>
  [...words].reduce((sum, c) => sum + (/[\d+−]/.test(c) ? 0.66 : /[.,]/.test(c) ? 0.36 : 1), 0);

export function swingFigure({
  rows,
  sides = ['반대로 하면', '이렇게 하면'],
  unit = '',
  max = 0,
  digits,
}: SwingGiven) {
  // prettier-ignore
  const sorted = [...rows].sort((a, b) => far(b) - far(a));
  const longest = Math.max(max, ...rows.map(far)) || 1;
  const both = rows.some((r) => r.opposite !== undefined);
  const full = (v: number | null, known = '모름') =>
    v === null ? known : plus(v) + fullAmount(v, unit);
  const sideOf = (r: SwingRow, side: 0 | 1) => {
    const v = side ? r.value : r.opposite;
    if (v === undefined) return undefined;
    return {
      side: side ? ('right' as const) : ('left' as const),
      way: !v ? undefined : v < 0 ? ('loss' as const) : ('gain' as const),
      run: Number(((Math.abs(v ?? 0) / longest) * 100).toFixed(2)),
      words: v === null ? (r.known ?? '모름') : plus(v) + shortAmount(v, undefined, digits),
      said: `${[r.name, r.note].filter(Boolean).join(', ')}\n${sides[side]} ${full(v, r.known)}`,
    };
  };
  const drawn = sorted.map((r) => ({
    name: r.name,
    note: r.note,
    left: sideOf(r, 0),
    right: sideOf(r, 1),
  }));
  const words = drawn.flatMap((r) => [r.left?.words ?? '', r.right?.words ?? '']);
  return {
    both,
    sides,
    room: Number(Math.max(0, ...words.map(widthOf)).toFixed(2)),
    rows: drawn,
    table: {
      heads: ['이름', ...(both ? sides : [sides[1]])],
      rows: sorted.map((r) => ({
        name: r.note ? `${r.name} (${r.note})` : r.name,
        cells: (both ? [r.opposite, r.value] : [r.value]).map((v) => ({
          words: v === undefined ? '없음' : full(v, r.known),
          long: false,
        })),
      })),
    },
  };
}
