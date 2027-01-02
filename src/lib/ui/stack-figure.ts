/* stack-figure.ts: where the layers of `stacked-areas` stand, in which order, and what they say. The registry and the React
   component draw from the same answers. Places are in percent of the plot. No DOM. */
import {
  axisLines,
  axisWords,
  boundOf,
  dateWords,
  fullAmount,
  huesOf,
  lineFigure,
  tableFigure,
  unknownWords,
  type LinePoint,
} from './figures';
import type { PartCategory } from './react';
import { spread, type TimeNote } from './time-notes';

/** One time of a part; `value` null where it is not known, with what is `known` of it and the `reason`. With `atLeast`
    on one part the whole is known no better, and its shares are bounds. */
export type StackPoint = Pick<
  LinePoint,
  'month' | 'value' | 'reason' | 'known' | 'name' | 'atLeast'
>;
/** One part of the whole: its name, and its amounts in the same times as the others. */
export interface StackPart {
  name: string;
  /** Its hue in every chart; by its place in the order when left out. */
  category?: PartCategory;
  points: StackPoint[];
}
export interface StackGiven {
  parts: StackPart[];
  unit?: string;
  /** `steady`: the part that moves least at the foot, the one that moves most at the top. `given`: the first at the foot. */
  order?: 'steady' | 'given';
  /** How many layers there are at most, six or fewer: the smallest parts past it are one layer, 그 밖 N개. */
  limit?: number;
}

const MOST = 6;
const places = (n: number) => Number(n.toFixed(2)) || 0;
const amount = (p?: StackPoint) => Math.max(0, p?.value ?? 0); // a part of a whole is never under zero

/** Of amounts of which one is known only as the least it can be, the sum is no better known. */
const sumOf = (points: (StackPoint | undefined)[]) => ({
  value: points.reduce((all, p) => all + amount(p), 0),
  ...(points.some((p) => p?.atLeast) && { atLeast: true }),
});
/** The name of a time, from the first part that has one. */
const nameAt = (parts: { points: StackPoint[] }[], month: string) => {
  const name = parts.flatMap((p) => p.points).find((p) => p.month === month && p.name)?.name;
  return name ? { name } : {};
};

/** The parts over the same times, and the smallest gathered into one where there are more than `limit`. */
function gathered(parts: StackPart[], times: string[], limit: number) {
  const even = parts.map(({ name, category, points }) => {
    const at = new Map(points.map((p) => [p.month, p]));
    return {
      name,
      category,
      points: times.map((month) => at.get(month) ?? { month, value: null }),
    };
  });
  const coloured = (all: typeof even) => {
    const hues = huesOf(all);
    return all.map((p, i) => ({ ...p, ...hues[i]! }));
  };
  if (even.length <= limit) return coloured(even);
  const size = (p: StackPart) => p.points.reduce((all, q) => all + amount(q), 0);
  const kept = new Set([...even].sort((a, b) => size(b) - size(a)).slice(0, limit - 1));
  const rest = even.filter((p) => !kept.has(p));
  return [
    ...coloured(even.filter((p) => kept.has(p))),
    {
      name: `그 밖 ${rest.length}개`,
      category: 'rest',
      style: undefined,
      points: times.map((month, i): StackPoint => {
        const lost = rest.find((p) => p.points[i]!.value === null);
        /* what is known of one is not known of them all */
        if (lost) return { ...lost.points[i]!, month, known: undefined };
        return { month, ...sumOf(rest.map((p) => p.points[i])) };
      }),
    },
  ];
}

/** How far a part goes from its least to its greatest amount. */
const moves = ({ points }: Pick<StackPart, 'points'>) => {
  const known = points.filter((p) => p.value !== null).map(amount);
  return known.length ? Math.max(...known) - Math.min(...known) : 0;
};

/** The share of a part at one time in all of them. Out of a whole that may be larger it is 이하, of a part that may be
    larger itself 이상; where both may be, nothing can be said. */
const shareOf = (p: StackPoint, all: StackPoint[]) => {
  const sum = all.reduce((n, q) => n + amount(q), 0);
  const share = sum ? (amount(p) / sum) * 100 : 0;
  const tiny = share > 0 && share < 0.5;
  const words = tiny ? '1% 미만' : `${Math.round(share)}%`;
  const others = all.some((q) => q !== p && q.atLeast);
  if (p.atLeast) return others || tiny ? '' : words + (share < 100 ? ' 이상' : '');
  return others && share && !tiny ? `${words} 이하` : words;
};

export function stackFigure({ parts, unit = '', order = 'steady', limit = MOST }: StackGiven) {
  const times = [...new Set(parts.flatMap((p) => p.points.map((q) => q.month)))].sort();
  const layers = gathered(parts, times, Math.min(MOST, Math.max(2, limit)));
  if (order === 'steady') layers.sort((a, b) => moves(a) - moves(b));
  /* a whole with a part that is not known is not known either */
  const whole = times.map((month, i): StackPoint => {
    const lost = layers.find((l) => l.points[i]!.value === null)?.points[i];
    return {
      ...(lost ?? { month, ...sumOf(layers.map((l) => l.points[i])) }),
      ...nameAt(parts, month),
    };
  });
  const scale = axisLines([0, ...whole.map(amount)]);
  const write = axisWords(scale);
  const top = scale.at(-1)!;
  /* the whole is a line of its own, with the names of the times: the scale runs from zero to the same top */
  const line = lineFigure(whole, unit);
  const n = times.length;
  const x = (i: number) => places(n > 1 ? (i / (n - 1)) * 100 : 100);
  const y = (v: number) => places(100 - (v / top) * 100);
  const feet = layers.map((_, k) =>
    times.map((_, i) => layers.slice(0, k).reduce((all, l) => all + amount(l.points[i]), 0)),
  );
  /* the times that are known without a gap between them */
  const runs: number[][] = [];
  whole.forEach((p, i) => {
    if (p.value === null) return;
    if (i && whole[i - 1]!.value !== null) runs.at(-1)!.push(i);
    else runs.push([i]);
  });
  const edge = (run: number[], at: (i: number) => number): [number, number][] =>
    /* one time alone is a narrow strip: an area needs a width */
    run.length > 1
      ? run.map((i) => [x(i), at(i)])
      : [-0.75, 0.75].map((off) => [
          places(Math.min(100, Math.max(0, x(run[0]!) + off))),
          at(run[0]!),
        ]);
  const pathOf = (at: (i: number) => number) =>
    runs
      .map(
        (run) =>
          `M${edge(run, at)
            .map((p) => p.join(' '))
            .join('L')}`,
      )
      .join('');

  const last = line.marks.findIndex((m) => m.now);
  const sum = last < 0 ? 0 : whole[last]!.value!;
  /* from the top down, as they are drawn */
  const names =
    last < 0
      ? []
      : [
          {
            key: '',
            name: '합계',
            category: undefined,
            style: undefined,
            words: write.amount(sum) + boundOf(whole[last]),
            y: y(sum),
          },
          ...layers
            .map((l, k) => ({
              key: l.name,
              name: l.name,
              category: l.category,
              style: l.style,
              words: shareOf(
                l.points[last]!,
                layers.map((o) => o.points[last]!),
              ),
              y: y(feet[k]![last]! + amount(l.points[last]) / 2),
            }))
            .reverse(),
        ];
  return {
    lines: scale.map((v) => ({ y: y(v), words: write.line(v) })),
    areas: layers.flatMap((l, k) => {
      const foot = (i: number) => y(feet[k]![i]!);
      const head = (i: number) => y(feet[k]![i]! + amount(l.points[i]));
      return runs.map((run) => ({
        key: `${l.name} ${run[0]}`,
        category: l.category,
        style: l.style,
        shape: [...edge(run, head), ...edge(run, foot).reverse()]
          .map((p) => p.map((v) => `${v}%`).join(' '))
          .join(', '),
      }));
    }),
    /* between two layers, and over them all */
    seams: layers
      .slice(1)
      .map((_, k) => pathOf((i) => y(feet[k + 1]![i]!)))
      .join(''),
    whole: pathOf((i) => y(whole[i]!.value!)),
    marks: line.marks.map((m, i) => {
      const said = [...layers].reverse().map((l) => {
        const p = l.points[i]!;
        const share =
          whole[i]!.value &&
          shareOf(
            p,
            layers.map((o) => o.points[i]!),
          );
        return p.value === null
          ? `${l.name} ${unknownWords(p)}`
          : `${l.name} ${fullAmount(p.value, unit)}${boundOf(p)}${share ? ` (${share})` : ''}`;
      });
      const date = dateWords(whole[i]!);
      const all = whole[i]!.value;
      const head = all === null ? '합계 모름' : `합계 ${fullAmount(all, unit)}${boundOf(whole[i])}`;
      return {
        ...m,
        y: all === null ? 100 : y(all),
        unknown: all === null,
        words: `${date} ${[head, ...said].join(', ')}`,
        tip: [date, head, ...said].join('\n'),
        /* a large box: beside its place, and over it in the middle, where a phone has no room beside it */
        stop: m.now || (last < 0 && i === 0), // with no known time at all the first takes the Tab key
        side: m.x < 34 ? ('right' as const) : m.x > 66 ? ('left' as const) : ('top' as const),
      };
    }),
    /* what is not known, in words, from the last time that is to the next */
    gaps: gapsOf(whole, x),
    periods: line.periods,
    room: line.room,
    names: spread(names.map((p) => p.y)).map((place, i) => ({ ...names[i]!, place })),
  };
}

function gapsOf(whole: StackPoint[], x: (i: number) => number) {
  const gaps: { from: number; to: number; words: string }[] = [];
  whole.forEach((p, i) => {
    if (p.value !== null) return;
    const to = x(Math.min(whole.length - 1, i + 1));
    if (i && whole[i - 1]!.value === null) {
      const gap = gaps.at(-1)!;
      gap.to = to;
      if (gap.words === '모름' && p.reason) gap.words = p.reason;
    } else gaps.push({ from: x(Math.max(0, i - 1)), to, words: p.reason ?? '모름' });
  });
  return gaps;
}

/** The figures as a table: a column a part, as they were given, the whole after them, and what was done. */
export function stackTable(
  { parts, unit = '' }: Pick<StackGiven, 'parts' | 'unit'>,
  notes?: TimeNote[],
) {
  const times = [...new Set(parts.flatMap((p) => p.points.map((q) => q.month)))].sort();
  const all = {
    name: '합계',
    points: times.map((month): StackPoint => {
      const row = parts.map((p) => p.points.find((q) => q.month === month));
      return row.some((p) => p?.value == null) ? { month, value: null } : { month, ...sumOf(row) };
    }),
  };
  return tableFigure([...parts, all], unit, undefined, notes);
}
