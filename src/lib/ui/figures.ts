/* figures.ts: where the marks of the figure parts stand (`line-chart`, `column-chart`, `rank-bars`, `split-bar`) and how
   their amounts are written. The registry and the React components draw from the same answers. Places are in percent.
   Months are `YYYY-MM`, days `YYYY-MM-DD`. No DOM. */
import { groupNumber } from './number-text';
import type { Category } from './react';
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
  /** With `forecast`, in a line: how low and how high it may come. Both, or neither is drawn. */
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
type LineSeries = { name: string; points: LinePoint[] };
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

/** An amount in short: 922만, 1.2억. `step` is the distance between the lines of an axis: as many decimals as tell its
    lines apart, where the amount alone gets one below 10만 and 100억. */
export const shortAmount = (n: number, step?: number): string => {
  const abs = Math.abs(n);
  const inUnit = (unit: number, below: number) => {
    let places = abs / unit < below ? 1 : 0;
    if (step) for (places = 0; places < 4 && tidy((step / unit) * 10 ** places) % 1;) places++;
    return tidy(Number((abs / unit).toFixed(places)));
  };
  const man = inUnit(1e4, 10);
  const words =
    man >= 1e4
      ? `${groupNumber(inUnit(1e8, 100))}억`
      : abs >= 1e4
        ? `${groupNumber(man)}만`
        : groupNumber(tidy(abs));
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

const figuresOf = (points: { value: number | null; before?: number }[]) =>
  points.flatMap((p) => [p.value, p.before ?? null]).filter((v): v is number => v !== null);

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
export function sharedScale(...series: { value: number | null; before?: number }[][]): FigureScale {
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
const BOUNDS = { high: '높으면', low: '낮으면' };
type Ranged = MonthFigure & { value: number; low: number; high: number };
/** A month to come that says how low and how high it may come. */
const isRanged = (p?: MonthFigure): p is Ranged =>
  !!p?.forecast && p.value !== null && p.low !== undefined && p.high !== undefined;
const rangeWords = (p: MonthFigure, unit: string) =>
  isRanged(p)
    ? [`${BOUNDS.high} ${fullAmount(p.high, unit)}`, `${BOUNDS.low} ${fullAmount(p.low, unit)}`]
    : [];
/** When it is: 2026.09.07, or with a name of its own 37주 (2026.09.07). */
export const dateWords = ({ month, name }: Pick<LinePoint, 'month' | 'name'>) => {
  const date = month.replaceAll('-', '.');
  return name ? `${name} (${date})` : date;
};
/** The number a month or a day is named by, or its own name. */
const nameOf = ({ month, name }: LinePoint) => name ?? String(Number(month.slice(-2)));
/** How wide the names of a chart are at most, in em, with the air to the next one; nothing where none has its own. */
const roomOf = (points: LinePoint[]) => {
  if (!points.some((p) => p.name)) return undefined;
  const wide = (name: string) =>
    [...name].reduce((all, c) => all + (c === ' ' ? 0.3 : c < '\u0100' ? 0.62 : 1), 0.6);
  return Number(Math.max(...points.map((p) => wide(nameOf(p)))).toFixed(2));
};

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
  return heads.map(({ x, words }) => ({ x, words }));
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

export function lineFigure(points: LinePoint[], unit = '', target?: number) {
  const n = points.length;
  const now = currentOf(points);
  const bounds = points.filter(isRanged).flatMap((p) => [p.low, p.high]);
  const lines = axisLines([
    ...figuresOf(points),
    ...bounds,
    ...(target === undefined ? [] : [target]),
  ]);
  const write = axisWords(lines);
  const [low, high] = [lines[0]!, lines[lines.length - 1]!];
  const y = (v: number) => tidy(((high - v) / (high - low)) * 100);
  const marks = points.map((p, i) => ({
    ...monthMark(p, i, n, now, unit),
    words: [`${dateWords(p)} ${amountWords(p, unit)}`, ...rangeWords(p, unit)].join(', '),
    tip: [`${dateWords(p)} ${amountWords(p, unit)}`, ...rangeWords(p, unit)].join('\n'),
    atLeast: !!boundOf(p),
    x: n > 1 ? tidy((i / (n - 1)) * 100) : 100,
    y: p.value === null ? null : y(p.value),
  }));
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
  const ahead = points.map((p) => p.value !== null && !!p.forecast).lastIndexOf(true);
  /* the range opens from the current month, where low and high are still one */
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
  const rangeEnds = last && [
    { kind: 'high', name: BOUNDS.high, words: write.amount(last.high), y: y(last.high) },
    { kind: 'forecast', name: KINDS.forecast, words: write.amount(last.value), y: y(last.value) },
    { kind: 'low', name: BOUNDS.low, words: write.amount(last.low), y: y(last.low) },
  ];
  const endAt = (i: number) => {
    const last = points[i]?.value;
    if (last == null) return undefined;
    const [here, next] = [marks[i]!.y!, marks[i + 1]?.y];
    return {
      x: marks[i]!.x,
      y: here,
      words: write.amount(last) + boundOf(points[i]),
      /* a line that goes on from it runs past its words, on the other side */
      side: next == null ? undefined : next < here ? ('below' as const) : ('above' as const),
    };
  };
  return {
    lines: lines.map((v) => ({ y: y(v), words: write.line(v) })),
    path: pathOf((i) => !points[i]!.forecast),
    marks,
    periods: periodsOf(points, (i) => marks[i]!.x),
    room: roomOf(points),
    end: endAt(now),
    /* the forecast goes on from the current month */
    forecast:
      ahead < 0
        ? undefined
        : { path: pathOf((i) => i === now || !!points[i]!.forecast), end: endAt(ahead)! },
    range: rangeEnds && {
      ground: ground(),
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

/** The months of several series, each with its figure in every one of them. */
const monthRows = (series: LineSeries[]) =>
  [...new Set(series.flatMap((s) => s.points.map((p) => p.month)))]
    .sort()
    .map((month) =>
      series.map(
        (s): LinePoint => s.points.find((p) => p.month === month) ?? { month, value: null },
      ),
    );

/** The figures of a line or column chart as a table: a row a month, a column a series, every amount in full, one that is
    expected or not known in the words the chart says it with. The amount to reach is a last row, what was done a last
    column, on the time it stands on or after. */
export function tableFigure(
  given: LinePoint[] | LineSeries[],
  unit = '',
  target?: number,
  notes: TimeNote[] = [],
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
  return {
    heads: [
      rows.some((row) => named(row).name)
        ? '때'
        : rows.some(([p]) => p!.month.length > 7)
          ? '날'
          : '달',
      ...(series.length ? series.map((s) => s.name) : ['값']),
      ...sides.map((side) => BOUNDS[side]),
      ...(done.length ? ['표시한 일'] : []),
    ],
    rows: [
      ...rows.map((row, i) => ({
        name: dateWords(named(row)),
        cells: [
          ...row.map((p) => ({
            words: amountWords(p, unit),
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
                ...[fullAmount(target, unit), ...sides.map(() => '')].map((words) => ({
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
  let min = Math.min(0, scale.min ?? own.min);
  let max = Math.max(0, scale.max ?? own.max);
  const lines = scale.axis ? axisLines([min, max]) : [];
  if (lines.length) [min, max] = [lines[0]!, lines[lines.length - 1]!];
  const size = max - min || 1;
  const rows = monthRows(series);
  const points = series.length
    ? rows.map((row) => row.find((p) => p.value !== null && !p.forecast) ?? row[0]!)
    : (given as MonthFigure[]);
  const now = currentOf(points);
  const y = (v: number) => tidy(((max - Math.min(max, Math.max(min, v))) / size) * 100);
  const zero = max || min ? y(0) : 100;
  const columnOf = (p: MonthFigure) => {
    const at = p.value ? y(p.value) : zero;
    return {
      kind: kindOf(p),
      empty: !p.value,
      unknown: p.value === null && !!unknownNote(p),
      below: (p.value ?? 0) < 0,
      top: Math.min(at, zero),
      height: tidy(Math.abs(zero - at)),
    };
  };
  return {
    zero,
    lines: lines.map((v) => ({ y: y(v), words: axisWords(lines).line(v) })),
    legend: (['unfinished', 'forecast'] as const)
      .filter((kind) => (series.length ? rows.flat() : points).some((p) => kindOf(p) === kind))
      .map((kind) => ({ kind, words: KINDS[kind] })),
    periods: periodsOf(points, (i) => tidy(((i + 0.5) / points.length) * 100)),
    marks: points.map((p, i) => {
      const mark = { ...monthMark(p, i, points.length, now, unit), ...columnOf(p) };
      const row = rows[i];
      if (!row) return { ...mark, tip: mark.words, columns: undefined };
      const said = row.map((q, k) => `${series[k]!.name} ${amountWords(q, unit)}`);
      return {
        ...mark,
        words: `${dateWords(p)} ${said.join(', ')}`,
        tip: [dateWords(p), ...said].join('\n'),
        columns: row.map(columnOf),
      };
    }),
  };
}

/** Where each bar begins and how far it runs, and where the mark of the last period stands, between the least and the
    greatest of them all or on the scale given; `zero` is the place a bar begins at, or ends when it is below zero. */
export function rankFigure(
  rows: { value: number; before?: number }[],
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
      from: Math.min(zero, x(r.value)),
      width: tidy(Math.abs(x(r.value) - zero)),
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
    `style` names the pattern by the place, for two hues may share one. */
export function huesOf(parts: { category?: Category }[]) {
  const given = parts.map((p) => p.category && String(p.category));
  const used = new Set(given);
  const avoided = new Set([...given, ...given.map((hue) => hue && NEAR[hue])]);
  const hues = given.map((own, i) => {
    const place = String(i + 1);
    if (own || i > 11 || avoided.has(place)) return own;
    used.add(place);
    return place;
  });
  const own = given.some(Boolean);
  return hues.map((hue, i) => {
    const left = Array.from({ length: 12 }, (_, k) => String(k + 1)).filter((n) => !used.has(n));
    const free = left.find((n) => !avoided.has(n)) ?? left[0];
    const category = hue || (free ?? String((i % 12) + 1));
    used.add(category);
    return { category, style: own ? { '--_mask': `var(--_${PATTERNS[i % 6]})` } : undefined };
  });
}

/** The share of each part in words, with `digits` after the point, and its step of the ramp: 1 to 4 from strong to pale,
    5 white, 6 grey, 7 to 12 the same again with stripes, as the last of which every further part is drawn too. With a
    `category` on any part, those without one and without a `tone` get a free hue in place of a step. A part that is not
    known has no share; the others are shares of what is known. */
export function splitFigure(
  parts: { value: number | null; tone?: number; category?: Category }[],
  digits = 0,
): { share: number; words: string; tone?: string; category?: string }[] {
  const sum = parts.reduce((all, p) => all + Math.max(0, p.value ?? 0), 0) || 1;
  const least = 10 ** -digits;
  const own = parts.some((p) => p.category);
  /* the steps of the ramp are of the first hue */
  const hues = huesOf(parts.map((p) => (p.category || !p.tone ? p : { category: 1 })));
  return parts.map((p, i) => {
    if (p.value === null) return { share: 0, words: '', tone: 'none' };
    const share = (Math.max(0, p.value) / sum) * 100;
    return {
      share: tidy(share),
      words: share > 0 && share < least / 2 ? `${least}% 미만` : `${share.toFixed(digits)}%`,
      ...(own && (p.category || !p.tone)
        ? { category: hues[i]!.category }
        : { tone: String(p.tone ?? Math.min(12, i + 1)) }),
    };
  });
}

/** The arrow keys, Home and End go from mark to mark of a chart, which is one stop of the Tab key; the numbers of what was
    done (time-notes.ts) are another. */
export function moveMark(e: {
  key: string;
  target: EventTarget | null;
  currentTarget: EventTarget | null;
  preventDefault(): void;
}): void {
  const numbers = '.ui-line-chart__marks';
  const own = (m: EventTarget | null) => (m as HTMLElement).closest(numbers);
  const marks = [
    ...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=img]'),
  ].filter((m) => own(m) === own(e.target));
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
  if (!next) return;
  marks.forEach((m) => (m.tabIndex = m === next ? 0 : -1));
  next.focus();
}
