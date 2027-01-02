/* figures.ts: where the marks of the figure parts stand (`line-chart`, `column-chart`, `rank-bars`, `split-bar`) and how
   their amounts are written. The registry and the React components draw from the same answers. Places are in percent.
   Months are `YYYY-MM`, days `YYYY-MM-DD`. No DOM. */
import { groupNumber } from './number-text';
import type { Category, PartCategory } from './react';
import { noteFigure, spread, type TimeNote } from './time-notes';

/** What can be said of an amount that is not known exactly: never drawn as an amount, nor counted in a sum. */
export interface Unknown {
  /** What is known of it (3명 미만), said as it is. */
  known?: string;
  /** Why it, or no more of it, is known (분실). */
  reason?: string;
}
/** What is known of it, and the reason behind it; empty where neither is given. */
export const unknownNote = ({ known, reason }: Unknown) =>
  [known, reason].filter(Boolean).join(', ');
/** The words in the place of its amount: 3명 미만, or 모름: 분실. `none` where neither is given. */
export const unknownWords = (p: Unknown, none = '모름') =>
  !p.known && p.reason ? `모름: ${p.reason}` : unknownNote(p) || none;

/** One month's figure; `null` where there is none yet, or where it is not known, with what is `known` of it and the
    `reason`. A column says them, and has a dash in its place. */
export interface MonthFigure extends Unknown {
  /** `YYYY-MM`, or `YYYY-MM-DD` for a figure a day. */
  month: string;
  value: number | null;
  /** What is expected, not what was: a line and a column draw it dashed and say 예상. */
  forecast?: boolean;
  /** In a line: how low and how high it may come, or for a month that is known how low and how high it was expected.
      Both, or neither is drawn. With `value` null they stand alone. */
  low?: number;
  high?: number;
  /** The month still runs: its value is what there is so far. A column draws it paler with a dashed edge and says 진행 중. */
  unfinished?: boolean;
}
/** A point of a `line-chart` or of a part of `stacked-areas`. */
export interface LinePoint extends MonthFigure {
  /** What the axis calls it, for times that are no single month or day (37주, 9월 3주); its date is said beside it. */
  name?: string;
  /** Only the least it can be is known: drawn at that amount with an arrow up, and said as 이상. */
  atLeast?: boolean;
}
/** One of several lines: what it is, and its points. */
export interface LineSeries {
  name: string;
  /** Its hue in every chart; by its place in the order when left out. */
  category?: Category;
  points: LinePoint[];
}
/** One of several amounts a month: what it is, and its months. */
export interface MonthSeries {
  name: string;
  /** Its hue in every chart; by its place in the order when left out. */
  category?: Category;
  points: MonthFigure[];
}
export interface FigureScale {
  min: number;
  max: number;
}

const tidy = (n: number) => Number(n.toPrecision(12)) || 0; // no 0.30000000000000004, no -0
const signed = (n: number, words: string) => (n < 0 && /[1-9]/.test(words) ? `−${words}` : words);

/** An amount in full: 9,220,000원, with a true minus sign. */
export const fullAmount = (n: number, unit = ''): string =>
  signed(n, groupNumber(Math.abs(n))) + unit;

/** With so many decimals at most; a smaller amount keeps its first digit, for it is not zero. */
const inDigits = (n: number, digits: number) =>
  tidy(Number(n.toFixed(digits))) || tidy(Number(n.toPrecision(1)));
/** An amount in this unit, which is said once beside all of them: 922 of 만, 1.2 and 0.03 too. */
export const amountIn = (n: number, unit: '만' | '억'): string => {
  const abs = Math.abs(n) / (unit === '억' ? 1e8 : 1e4);
  return signed(n, groupNumber(inDigits(abs, abs < 10 ? 1 : 0)));
};

/** An amount in short: 922만, 1.2억. `step` is the distance between the lines of an axis: as many decimals as tell its
    lines apart, where the amount alone gets one below 10만 and 100억; with `digits` every amount has up to so many. */
export const shortAmount = (n: number, step?: number, digits?: number): string => {
  const abs = Math.abs(n);
  const inUnit = (unit: number, below: number) => {
    let places = digits ?? (abs / unit < below ? 1 : 0);
    if (step) for (places = 0; places < 4 && tidy((step / unit) * 10 ** places) % 1;) places++;
    return inDigits(abs / unit, places);
  };
  const man = inUnit(1e4, 10);
  const words =
    man >= 1e4
      ? `${groupNumber(inUnit(1e8, 100))}억`
      : abs >= 1e4
        ? `${groupNumber(man)}만`
        : groupNumber(digits === undefined ? tidy(abs) : inDigits(abs, digits));
  return signed(n, words);
};

/** What an amount in short says, as a number: 12,340,000 of 1,234만. */
const saidBy = (words: string) =>
  tidy(
    Number(words.replace('−', '-').replace(/[^\d.-]/g, '')) *
      (words.endsWith('억') ? 1e8 : words.endsWith('만') ? 1e4 : 1),
  );

/** How the amounts on a value axis are written, and those that stand beside it: in short, and in full where two of its
    lines would read the same in short (1.2345억 twice). An amount beside it never reads as a line that it is not on, or
    beyond one: it is as short as that allows, else as fine as the lines (1,234.4만), else in full. */
export function axisWords(lines: number[]) {
  const step = lines[1]! - lines[0]!;
  const full = new Set(lines.map((v) => shortAmount(v, step))).size < lines.length;
  return {
    line: (v: number) => (full ? fullAmount(v) : shortAmount(v, step)),
    amount: (v: number) =>
      [shortAmount(v), shortAmount(v, step)].find(
        (words) =>
          !full && lines.every((l) => Math.sign(saidBy(words) - l) === Math.sign(tidy(v) - l)),
      ) ?? fullAmount(v),
  };
}

type Sized = { value: number | null; before?: number; of?: number };
const figuresOf = (points: Sized[]) =>
  points
    .flatMap((p) => [p.value, p.before ?? null, p.of ?? null])
    .filter((v): v is number => v !== null);

/** The lines of a value axis: 1, 2 or 5 times a power of ten apart, four or five of them, from under the least value to
    over the greatest. It need not start at zero, and does not cross it for the values' sake alone. Whole values have
    whole lines; where all are one amount, whole in the 만 or 억 that it is written in too. `most`: how many steps at
    most, where the room is worth more than few lines. */
export function axisLines(values: number[], most = 4): number[] {
  const low = values.length ? Math.min(...values) : 0;
  const high = values.length ? Math.max(...values) : 0;
  const size = high - low || Math.abs(high) || 1;
  const units = low === high && high ? [1e8, 1e4, 1] : [1];
  const least = units.find((unit) => values.every((v) => v % unit === 0)) ?? 0;
  for (let power = Math.max(Math.floor(Math.log10(size)) - 1, Math.log10(least)); ; power++)
    for (const times of [1, 2, 5]) {
      const step = tidy(times * 10 ** power);
      let from = Math.floor(tidy(low / step));
      let to = Math.ceil(tidy(high / step));
      if (to - from > most) continue;
      while (to - from < 3) {
        const under = low / step - from < to - high / step && !(from <= 0 && low >= 0);
        if (under) from--;
        else to++;
      }
      return Array.from({ length: to - from + 1 }, (_, i) => tidy((from + i) * step));
    }
}

/** One scale for several column charts or rank bars, so that they can be compared: zero, and the least and the greatest
    of all their values. */
export function sharedScale(...series: Sized[][]): FigureScale {
  const all = series.flatMap(figuresOf);
  return { min: Math.min(0, ...all), max: Math.max(0, ...all) };
}

/** The current month: the last one that has a figure which is no forecast. */
const currentOf = (points: MonthFigure[]) =>
  points.map((p) => p.value !== null && !p.forecast).lastIndexOf(true);

/** The word for an amount that is not final. */
export const KINDS = { unfinished: '진행 중', forecast: '예상' };
/** What sets a month's amount apart from one that is settled. */
const kindOf = (p: MonthFigure) =>
  p.value === null
    ? undefined
    : p.forecast
      ? ('forecast' as const)
      : p.unfinished
        ? ('unfinished' as const)
        : undefined;

/** What stands after an amount of which only the least is known. */
export const boundOf = (p?: LinePoint) => (p?.atLeast && p.value !== null ? ' 이상' : '');
const amountWords = (p: LinePoint, unit: string) =>
  p.value === null
    ? unknownWords(p, '없음')
    : [KINDS[kindOf(p)!], fullAmount(p.value, unit)].filter(Boolean).join(' ') + boundOf(p);
/** What the two edges of a range are called, and the line between them where it has a name of its own. */
export interface RangeWords {
  high: string;
  low: string;
  middle?: string;
}
const BOUNDS: RangeWords = { high: '높으면', low: '낮으면' };
type Ranged = MonthFigure & { low: number; high: number };
/** A month that says how low and how high it may come, or was expected to. */
const isRanged = (p?: MonthFigure): p is Ranged => p?.low !== undefined && p.high !== undefined;
/** What a month says, and after it the two edges of its range; of one that has the range alone, those. */
const lineWords = (p: LinePoint, unit: string, bounds: RangeWords) => {
  if (!isRanged(p)) return [`${dateWords(p)} ${amountWords(p, unit)}`];
  const name = p.value !== null && bounds.middle ? ` ${bounds.middle}` : '';
  const own = p.value !== null || unknownNote(p) ? ` ${amountWords(p, unit)}` : '';
  return [
    dateWords(p) + name + own,
    `${bounds.high} ${fullAmount(p.high, unit)}`,
    `${bounds.low} ${fullAmount(p.low, unit)}`,
  ];
};
/** When it is: 2026.09.07, or with a name of its own 37주 (2026.09.07). */
export const dateWords = ({ month, name }: Pick<LinePoint, 'month' | 'name'>) => {
  const date = month.replaceAll('-', '.');
  return name ? `${name} (${date})` : date;
};
/** The number a month or a day is named by, or its own name. */
const nameOf = ({ month, name }: LinePoint) => name ?? String(Number(month.slice(-2)));
/** About how wide words are, in em. */
export const wideOf = (words: string) =>
  [...words].reduce((all, c) => all + (c === ' ' ? 0.3 : c < '\u0100' ? 0.62 : 1), 0);
/** How wide the names of a chart are at most, in em, with the air to the next one; nothing where none has its own. */
const roomOf = (points: LinePoint[]) =>
  points.some((p) => p.name)
    ? Number(Math.max(...points.map((p) => wideOf(nameOf(p)) + 0.6)).toFixed(2))
    : undefined;

/** What stands once under the names, where it begins: the year when there are more than twelve months, or two of one
    name, and with days their month, unless their own names say it (9월 3주). The first is left out when the next one
    follows so soon that they would touch. */
const periodsOf = (points: LinePoint[], x: (i: number) => number) => {
  const days = points.some((p) => p.month.length > 7);
  const names = new Set(points.map(nameOf));
  if (!days && points.length <= 12 && names.size === points.length) return [];
  if (days && points.some((p) => p.name?.includes('월'))) return [];
  const heads = points
    .map((p, i) => ({
      begins: p.month.slice(0, -3) !== points[i - 1]?.month.slice(0, -3),
      i,
      x: x(i),
      words: days ? `${Number(p.month.slice(5, 7))}월` : p.month.slice(0, 4),
    }))
    .filter((p) => p.begins);
  if (heads[1] && heads[1].i < points.length / 8) heads.shift();
  /* how far the next one is, in percent: narrow, one that would touch it is left out */
  return heads.map(({ x, words }, i) => ({
    x,
    words,
    room: heads[i + 1] && tidy(heads[i + 1]!.x - x),
  }));
};

/** What a chart says of a month, and beside its mark on which side: at the ends of the chart, away from its edge. */
const monthMark = (p: LinePoint, i: number, n: number, now: number, unit: string) => ({
  key: p.month,
  name: nameOf(p),
  suffix: p.name ? '' : p.month.length > 7 ? '일' : '월',
  now: i === now,
  /* narrow, a name stands without its 월, and only at the ends with it (1월 2 3 … 12월), if the next one leaves room */
  whole: !p.name && (i === n - 1 || (i === 0 && nameOf(p).length < 2)),
  /* narrower still every other name from the current one is left out, then three of four: how many places it has */
  room: i === now ? 64 : (now - i) & (i - now),
  words: `${dateWords(p)} ${amountWords(p, unit)}`,
  side:
    n > 4 && i < 2 ? ('right' as const) : n > 4 && i > n - 3 ? ('left' as const) : ('top' as const),
});

/** Where the words of a target stand: at the end of its line, and on the side of it, that the amounts leave most free. */
const targetPlace = (marks: { x: number; y: number | null }[], y: number) => {
  const free = (at: 'start' | 'end', side: 'above' | 'below') =>
    Math.min(
      side === 'above' ? y : 100 - y,
      ...marks
        .filter((m) => m.y !== null && (at === 'start' ? m.x < 40 : m.x > 60))
        .map((m) => (side === 'above' ? y - m.y! : m.y! - y))
        .filter((room) => room >= 0),
    );
  const places = (['above', 'below'] as const).flatMap((side) =>
    (['start', 'end'] as const).map((at) => ({ at, side, room: free(at, side) })),
  );
  const { at, side } = places.reduce((best, p) => (p.room > best.room ? p : best));
  return { at, side };
};

/** `zero`: the scale has zero in it, and a line of its own stands there. `area`: a light ground from zero to the line. */
export function lineFigure(
  points: LinePoint[],
  unit = '',
  target?: number,
  {
    zero,
    area,
    rangeWords = BOUNDS,
  }: { zero?: boolean; area?: boolean; rangeWords?: RangeWords } = {},
) {
  const n = points.length;
  const now = currentOf(points);
  const bounds = points.filter(isRanged).flatMap((p) => [p.low, p.high]);
  const lines = axisLines([
    ...figuresOf(points),
    ...bounds,
    ...(target === undefined ? [] : [target]),
    ...(zero || area ? [0] : []),
  ]);
  const write = axisWords(lines);
  const [low, high] = [lines[0]!, lines[lines.length - 1]!];
  const y = (v: number) => tidy(((high - v) / (high - low)) * 100);
  const marks = points.map((p, i) => ({
    ...monthMark(p, i, n, now, unit),
    words: lineWords(p, unit, rangeWords).join(', '),
    tip: lineWords(p, unit, rangeWords).join('\n'),
    atLeast: !!boundOf(p),
    x: n > 1 ? tidy((i / (n - 1)) * 100) : 100,
    y: p.value === null ? null : y(p.value),
  }));
  const ahead = points.map((p) => p.value !== null && !!p.forecast).lastIndexOf(true);
  /* what answers to a pointer and to the keys: a month with an amount, or with a range alone, which has no dot */
  const spots = marks.flatMap((m, i) => {
    const p = points[i]!;
    const bare = m.y === null;
    const at = bare && isRanged(p) ? y((p.low + p.high) / 2) : m.y;
    /* in a small card only the current month, the last one expected and one alone between two gaps have a dot */
    const quiet =
      !bare &&
      i !== now &&
      i !== ahead &&
      [i - 1, i + 1].some((k) => marks[k] && marks[k].y !== null);
    return at === null ? [] : [{ ...m, y: at, bare, quiet, forecast: !!p.forecast }];
  });
  const stop = Math.max(
    0,
    spots.findIndex((m) => m.now),
  );
  const pathOf = (drawn: (i: number) => boolean) => {
    let pen = 'M';
    let path = '';
    marks.forEach((m, i) => {
      const here = m.y !== null && drawn(i);
      if (here) path += `${pen}${m.x} ${m.y}`;
      pen = here ? 'L' : 'M';
    });
    return path;
  };
  const filled = () =>
    runsOf(points)
      .map((run) => {
        const over = run.map((i) => `${marks[i]!.x} ${marks[i]!.y}`);
        return `M${[`${marks[run[0]!]!.x} ${y(0)}`, ...over, `${marks[run.at(-1)!]!.x} ${y(0)}`].join('L')}Z`;
      })
      .join('');
  /* where the current month has no range of its own, that of the next one opens from it: low and high are still one */
  const edge = (side: 'low' | 'high') =>
    points.flatMap((p, i) =>
      isRanged(p) || (i === now && isRanged(points[i + 1]))
        ? [{ i, at: `${marks[i]!.x} ${y(isRanged(p) ? p[side] : p.value!)}` }]
        : [],
    );
  const drawn = (side: 'low' | 'high') =>
    edge(side)
      .map(({ i, at }, k, all) => `${all[k - 1]?.i === i - 1 ? 'L' : 'M'}${at}`)
      .join('');
  const ground = () => {
    const [high, low] = [edge('high'), edge('low')];
    let path = '';
    for (let from = 0, k = 1; k <= high.length; k++) {
      if (k < high.length && high[k]!.i === high[k - 1]!.i + 1) continue;
      const run = [...high.slice(from, k), ...low.slice(from, k).reverse()];
      path += `M${run.map((p) => p.at).join('L')}Z`;
      from = k;
    }
    return path;
  };
  const last = points[points.map(isRanged).lastIndexOf(true)] as Ranged | undefined;
  /* what the line comes to stands between the two, or beyond them */
  const lead = last?.forecast && last.value !== null ? last : (points[ahead] ?? points[n - 1]);
  const rangeEnds =
    last &&
    onceEach([
      { kind: 'high', name: rangeWords.high, words: write.amount(last.high), y: y(last.high) },
      ...(lead && lead.value !== null
        ? [
            {
              kind: lead.forecast ? 'forecast' : 'now',
              name: rangeWords.middle ?? (lead.forecast ? KINDS.forecast : ''),
              words: write.amount(lead.value) + boundOf(lead),
              y: y(lead.value),
            },
          ]
        : []),
      { kind: 'low', name: rangeWords.low, words: write.amount(last.low), y: y(last.low) },
    ]).sort((a, b) => a.y - b.y);
  const endAt = (i: number) => {
    const last = points[i]?.value;
    if (last == null) return undefined;
    const [here, after] = [marks[i]!.y!, points[i + 1]];
    /* a month with a range alone has no amount: its range goes on */
    const next =
      marks[i + 1]?.y ?? (after && isRanged(after) ? y((after.low + after.high) / 2) : undefined);
    return {
      x: marks[i]!.x,
      y: here,
      words: write.amount(last) + boundOf(points[i]),
      /* a line that goes on from it runs past its words, on the other side */
      side: next == null ? undefined : next < here ? ('below' as const) : ('above' as const),
    };
  };
  return {
    lines: lines.map((v) => ({ y: y(v), words: write.line(v), zero: !!zero && v === 0 })),
    path: pathOf((i) => !points[i]!.forecast),
    area: area ? filled() : undefined,
    marks,
    spots: spots.map((m, i) => ({ ...m, stop: i === stop })),
    periods: periodsOf(points, (i) => marks[i]!.x),
    room: roomOf(points),
    /* at the edge of the chart the ends of the range have it among them */
    end: last && now === n - 1 ? undefined : endAt(now),
    /* the forecast goes on from the current month */
    forecast:
      ahead < 0
        ? undefined
        : { path: pathOf((i) => i === now || !!points[i]!.forecast), end: endAt(ahead)! },
    range: rangeEnds && {
      ground: ground(),
      /* under months that are known too: what is expected is then told from what came by its broken line */
      known: points.some((p) => isRanged(p) && !p.forecast && p.value !== null),
      bounds: [drawn('high'), drawn('low')],
      ends: spread(rangeEnds.map((e) => e.y)).map((place, i) => ({ ...rangeEnds[i]!, place })),
    },
    target:
      target === undefined
        ? undefined
        : {
            y: y(target),
            words: `목표 ${write.amount(target)}`,
            full: `목표 ${fullAmount(target, unit)}`,
            ...targetPlace(marks, y(target)),
          },
  };
}

/** The points that are known without a gap between them, by their places in the order. */
export const runsOf = (points: { value: number | null }[]) =>
  points.reduce<number[][]>((runs, p, i) => {
    if (p.value === null) return runs;
    if (i && points[i - 1]!.value !== null) runs.at(-1)!.push(i);
    else runs.push([i]);
    return runs;
  }, []);

/** Where the expected amount is one with an end of the range, both names stand before the one amount. */
const onceEach = <T extends { kind: string; name: string; words: string; y: number }>(ends: T[]) =>
  ends.reduce<T[]>((kept, e) => {
    const same = kept.find((k) => k.y === e.y && k.words === e.words);
    if (!same) return [...kept, e];
    same.name = [same.name, e.name].filter(Boolean).join('·');
    if (same.kind === 'high') same.kind = e.kind;
    return kept;
  }, []);

/** The months of several series, each with its figure in every one of them. */
export const monthRows = (series: LineSeries[]) =>
  [...new Set(series.flatMap((s) => s.points.map((p) => p.month)))]
    .sort()
    .map((month) =>
      series.map(
        (s): LinePoint => s.points.find((p) => p.month === month) ?? { month, value: null },
      ),
    );

/** A chart as a table: a name for each row and its words; `href` makes a name or an amount a link. */
export interface FigureRows {
  heads: string[];
  rows: {
    name: string;
    href?: string;
    cells: { words: string; long: boolean; href?: string }[];
  }[];
}

/** The figures of a line or column chart as a table: a row a month, a column a series, every amount in full, one that is
    expected or not known in the words the chart says it with. The amount to reach is a last row, what was done a last
    column, on the time it stands on or after. */
export function tableFigure(
  given: LinePoint[] | LineSeries[],
  unit = '',
  target?: number,
  notes: TimeNote[] = [],
  bounds: RangeWords = BOUNDS,
) {
  const series = given.filter((s): s is LineSeries => 'points' in s);
  const rows = series.length ? monthRows(series) : (given as LinePoint[]).map((p) => [p]);
  const named = (row: LinePoint[]) => row.find((p) => p.name) ?? row[0]!;
  const done = noteFigure(
    notes,
    rows.map(([p]) => p!.month),
  );
  const doneAt = (i: number, month: string) =>
    done
      .filter((n) => n.at === i)
      .map((n) => {
        const own = n.date === month.replaceAll('-', '.');
        return `${n.number}. ${n.words}${own ? '' : ` (${n.date})`}`;
      })
      .join(', ');
  const last = (words: string) => (done.length ? [{ words, long: true }] : []);
  /* how low and how high it may come: two columns more */
  const sides = !series.length && rows.some(([p]) => isRanged(p)) ? (['low', 'high'] as const) : [];
  /* a range alone, after all that is known, is a month still to come */
  const known = rows.map(([p]) => p!.value !== null && !p!.forecast).lastIndexOf(true);
  const toCome = (p: LinePoint, i: number) =>
    i > known && p.value === null && isRanged(p) && !unknownNote(p);
  return {
    heads: [
      rows.some((row) => named(row).name)
        ? '때'
        : rows.some(([p]) => p!.month.length > 7)
          ? '날'
          : '달',
      ...(series.length ? series.map((s) => s.name) : [(sides.length && bounds.middle) || '값']),
      ...sides.map((side) => bounds[side]),
      ...(done.length ? ['표시한 일'] : []),
    ],
    rows: [
      ...rows.map((row, i) => ({
        name: dateWords(named(row)),
        cells: [
          ...row.map((p) => ({
            words: toCome(p, i) ? '아직 없음' : amountWords(p, unit),
            long: p.value === null && !!p.reason,
          })),
          ...sides.map((side) => ({
            words: isRanged(row[0]) ? fullAmount(row[0][side], unit) : '',
            long: false,
          })),
          ...last(doneAt(i, row[0]!.month)),
        ],
      })),
      ...(target === undefined
        ? []
        : [
            {
              name: '목표',
              cells: [
                ...[
                  ...(series.length ? series : ['']).map(() => fullAmount(target, unit)),
                  ...sides.map(() => ''),
                ].map((words) => ({
                  words,
                  long: false,
                })),
                ...last(''),
              ],
            },
          ]),
    ],
  };
}

/** Where the columns of a chart stand between its least and its greatest amount, or from line to line of its `axis`. */
export function columnScale(least: number, most: number, axis?: boolean) {
  let min = Math.min(0, least);
  let max = Math.max(0, most);
  const lines = axis ? axisLines([min, max]) : [];
  if (lines.length) [min, max] = [lines[0]!, lines[lines.length - 1]!];
  const size = max - min || 1;
  const y = (v: number) => tidy(((max - Math.min(max, Math.max(min, v))) / size) * 100);
  const zero = max || min ? y(0) : 100;
  return {
    zero,
    y,
    lines: lines.map((v) => ({ y: y(v), words: axisWords(lines).line(v) })),
    columnOf: (value: number | null) => {
      const at = value ? y(value) : zero;
      return {
        empty: !value,
        below: (value ?? 0) < 0,
        top: Math.min(at, zero),
        height: tidy(Math.abs(zero - at)),
      };
    },
  };
}

/** One column a month, or with several series as many side by side in one mark. With `axis` the scale runs from line to
    line of a value axis. */
export function columnFigure(
  given: MonthFigure[] | MonthSeries[],
  scale: Partial<FigureScale> & { axis?: boolean } = {},
  unit = '',
) {
  const series = given.filter((s): s is MonthSeries => 'points' in s);
  const own = sharedScale(
    ...(series.length ? series.map((s) => s.points) : [given as MonthFigure[]]),
  );
  const { zero, lines, columnOf } = columnScale(
    scale.min ?? own.min,
    scale.max ?? own.max,
    scale.axis,
  );
  const rows = monthRows(series);
  const points = series.length
    ? rows.map((row) => row.find((p) => p.value !== null && !p.forecast) ?? row[0]!)
    : (given as MonthFigure[]);
  const now = currentOf(points);
  const drawn = (p: MonthFigure) => ({
    ...columnOf(p.value),
    kind: kindOf(p),
    unknown: p.value === null && !!unknownNote(p),
  });
  return {
    zero,
    lines,
    legend: (['unfinished', 'forecast'] as const)
      .filter((kind) => (series.length ? rows.flat() : points).some((p) => kindOf(p) === kind))
      .map((kind) => ({ kind, words: KINDS[kind] })),
    periods: periodsOf(points, (i) => tidy(((i + 0.5) / points.length) * 100)),
    marks: points.map((p, i) => {
      const mark = { ...monthMark(p, i, points.length, now, unit), ...drawn(p) };
      const row = rows[i];
      if (!row) return { ...mark, tip: mark.words, columns: undefined };
      const said = row.map((q, k) => `${series[k]!.name} ${amountWords(q, unit)}`);
      return {
        ...mark,
        words: `${dateWords(p)} ${said.join(', ')}`,
        tip: [dateWords(p), ...said].join('\n'),
        columns: row.map(drawn),
      };
    }),
  };
}

/** Where each bar begins and how far it runs, and where the mark of the last period stands, between the least and the
    greatest of them all or on the scale given; `zero` is the place a bar begins at, or ends when it is below zero. */
export function rankFigure(
  rows: { value: number | null; before?: number }[],
  scale: Partial<FigureScale> = {},
) {
  const own = sharedScale(rows);
  const min = Math.min(0, scale.min ?? own.min);
  const max = Math.max(0, scale.max ?? own.max);
  const x = (v: number) => tidy(((Math.min(max, Math.max(min, v)) - min) / (max - min || 1)) * 100);
  const zero = x(0);
  return {
    zero,
    runs: rows.map((r) => ({
      from: Math.min(zero, x(r.value ?? 0)),
      width: tidy(Math.abs(x(r.value ?? 0) - zero)),
      before: r.before === undefined ? undefined : x(r.before),
    })),
  };
}

const PATTERNS = ['whole', 'slanted', 'level', 'upright', 'counter', 'dots'];

/* hues that are almost one: in the default values, or in a theme's darker ones */
const NEAR: Record<string, string> = {
  1: '11',
  3: '10',
  4: '12',
  5: '9',
  9: '5',
  10: '3',
  11: '1',
  12: '4',
};

/** The hue of each part of a chart, as a number of a category: its own, or by its place in the order; where a given one is
    that hue or almost that, the first that is free, so that two parts are never alike by chance. With any hue given,
    `style` names the pattern by the place, for two hues may share one. The rest is grey and has none. */
export function huesOf(parts: { category?: PartCategory }[]) {
  const given = parts.map((p) => p.category && String(p.category));
  const used = new Set(given);
  const avoided = new Set([...given, ...given.map((hue) => hue && NEAR[hue])]);
  const hues = given.map((own, i) => {
    const place = String(i + 1);
    if (own || i > 11 || avoided.has(place)) return own;
    used.add(place);
    return place;
  });
  const own = given.some((hue) => hue && hue !== 'rest');
  return hues.map((hue, i) => {
    const left = Array.from({ length: 12 }, (_, k) => String(k + 1)).filter((n) => !used.has(n));
    const free = left.find((n) => !avoided.has(n)) ?? left[0];
    const category = hue || (free ?? String((i % 12) + 1));
    used.add(category);
    return {
      category,
      style: own && category !== 'rest' ? { '--_mask': `var(--_${PATTERNS[i % 6]})` } : undefined,
    };
  });
}

/** A share in words: never 0% or 100% of what is not nothing or not all, but 1% 미만 and 99% 넘음. `bound` (이상, 이하) is
    for a share of which only the least or the most is known. */
export const shareWords = (share: number, bound = '', digits = 0): string => {
  const least = 10 ** -digits;
  const [low, high] = [share > 0 && share < least / 2, share >= 100 - least / 2 && share < 100];
  const words = (Math.round(share / least) * least).toFixed(digits);
  if (bound && (bound === ' 이하' ? !low : share < 100))
    return `${low || high ? Number(share.toFixed(digits + 1)) : words}%${bound}`;
  return low ? `${least}% 미만` : high ? `${100 - least}% 넘음` : `${words}%`;
};

/** The share of each part in words, with `digits` after the point, and its step of the ramp: 1 to 4 from strong to pale,
    5 white, 6 grey, 7 to 12 the same again with stripes, as the last of which every further part is drawn too. With a
    `category` on any part, those without one and without a `tone` get a free hue in place of a step; `rest` alone is the
    grey after the steps and leaves them. A part that is not known has no share, nor has one below zero; the others are
    shares of what is left. `within` is its share of its `group`, where others are in that too. */
export function splitFigure(
  parts: { value: number | null; group?: string; tone?: number; category?: PartCategory }[],
  digits = 0,
): { share: number; words: string; within?: string; tone?: string; category?: string }[] {
  const shareIn = (value: number, all: typeof parts) => {
    const sum = all.reduce((n, p) => n + Math.max(0, p.value ?? 0), 0) || 1;
    const share = (Math.max(0, value) / sum) * 100;
    return { share, words: value < 0 ? '' : shareWords(share, '', digits) };
  };
  const own = parts.some((p) => p.category && p.category !== 'rest');
  /* the steps of the ramp are of the first hue */
  const hues = huesOf(parts.map((p) => (p.category || !p.tone ? p : { category: 1 })));
  return parts.map((p, i) => {
    if (p.value === null) return { share: 0, words: '', tone: 'none' };
    const { share, words } = shareIn(p.value, parts);
    const group = p.group ? parts.filter((q) => q.group === p.group) : [];
    return {
      share: tidy(share),
      words,
      ...(group.length > 1 &&
        words && { within: `${p.group} 가운데 ${shareIn(p.value, group).words}` }),
      ...(p.category || (own && !p.tone)
        ? { category: hues[i]!.category }
        : { tone: String(p.tone ?? Math.min(12, i + 1)) }),
    };
  });
}

/* what the Tab key may stop at in a chart: a mark, or in a `heat-grid` a cell or its link */
const marksIn = (chart: HTMLElement) => [
  ...chart.querySelectorAll<HTMLElement>(
    ':is([role=img], :is(a, button, td).ui-tooltip-anchor, a.ui-heat-grid__cell)[tabindex]',
  ),
];
const numbersOf = (m: HTMLElement) => m.closest('.ui-line-chart__marks');

/** The arrow keys, Home and End go from mark to mark of a chart, which is one stop of the Tab key; the numbers of what was
    done (time-notes.ts) are another. */
export function moveMark(e: {
  key: string;
  target: EventTarget | null;
  currentTarget: EventTarget | null;
  preventDefault(): void;
}): void {
  const own = numbersOf(e.target as HTMLElement);
  const marks = marksIn(e.currentTarget as HTMLElement).filter((m) => numbersOf(m) === own);
  const at = marks.indexOf(e.target as HTMLElement);
  if (at < 0) return;
  const to = {
    ArrowRight: at + 1,
    ArrowDown: at + 1,
    ArrowLeft: at - 1,
    ArrowUp: at - 1,
    Home: 0,
    End: marks.length - 1,
  }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  const next = marks[to];
  if (next) stopAt(next, marks);
}
/** The one of the marks that the Tab key stops at, and now. */
export function stopAt(next: HTMLElement, marks: Iterable<HTMLElement>): void {
  holdStop([...marks], next);
  next.focus();
}

/* the marks someone went to, each the stop of its group from then on */
const reached = new WeakSet<HTMLElement>();
/* In place of 0 on the mark the chart starts with, while another is the stop. React writes a tabindex only when its own
   value changes: so the start is still known after a render, and a new start is the 0 that nobody went to. */
const START = -2;

/** Leaves one stop of the Tab key in a group of marks: `next`, or else the one in focus, the one someone went to, the one
    the chart starts with. */
export function holdStop(marks: HTMLElement[], next?: HTMLElement): void {
  const stops = marks.filter((m) => m.tabIndex === 0);
  const start =
    marks.find((m) => m.tabIndex === START) ?? stops.find((m) => !reached.has(m)) ?? stops[0];
  const held = next ?? marks.find((m) => m.matches(':focus')) ?? marks.find((m) => reached.has(m));
  const stop = held ?? start ?? marks[0];
  for (const m of marks) {
    const to = m === stop ? 0 : m === start ? START : -1;
    if (m.tabIndex !== to) m.tabIndex = to;
    if (m === held) reached.add(m);
    else reached.delete(m);
  }
}
/** The same in each group of a chart: its marks, and the numbers of what was done. */
export function holdStops(chart: HTMLElement): void {
  const marks = marksIn(chart);
  holdStop(marks.filter((m) => !numbersOf(m)));
  holdStop(marks.filter(numbersOf));
}
