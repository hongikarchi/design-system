/* figures.ts: where the marks of the figure parts stand (`line-chart`, `column-chart`, `rank-bars`, `split-bar`) and how
   their amounts are written. The registry and the React components draw from the same answers. Places are in percent.
   Months are `YYYY-MM`. No DOM. */
import { groupNumber } from './number-text';

/** One month's figure; `null` where there is none yet. */
export interface MonthFigure {
  month: string;
  value: number | null;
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

const figuresOf = (points: MonthFigure[]) =>
  points.map((p) => p.value).filter((v): v is number => v !== null);

/** The lines of a value axis: 1, 2 or 5 times a power of ten apart, four or five of them, from under the least value to
    over the greatest. It need not start at zero, and does not cross it for the values' sake alone. */
export function axisLines(values: number[]): number[] {
  const low = values.length ? Math.min(...values) : 0;
  const high = values.length ? Math.max(...values) : 0;
  const size = high - low || Math.abs(high) || 1;
  for (let power = Math.floor(Math.log10(size)) - 1; ; power++)
    for (const times of [1, 2, 5]) {
      const step = tidy(times * 10 ** power);
      let from = Math.floor(tidy(low / step));
      let to = Math.ceil(tidy(high / step));
      if (to - from > 4) continue;
      while (to - from < 3) {
        const under = low / step - from < to - high / step && !(from <= 0 && low >= 0);
        if (under) from--;
        else to++;
      }
      return Array.from({ length: to - from + 1 }, (_, i) => tidy((from + i) * step));
    }
}

/** One scale for several column charts, so that their columns can be compared: zero, and the least and the greatest
    of all their values. */
export function sharedScale(...series: MonthFigure[][]): FigureScale {
  const all = series.flatMap(figuresOf);
  return { min: Math.min(0, ...all), max: Math.max(0, ...all) };
}

/** The current month: the last one that has a figure. */
const currentOf = (points: MonthFigure[]) => points.map((p) => p.value !== null).lastIndexOf(true);

/** What a chart says of a month, and beside its mark on which side: at the ends of the chart, away from its edge. */
const monthMark = (p: MonthFigure, i: number, n: number, now: number, unit: string) => ({
  key: p.month,
  name: `${Number(p.month.slice(5))}월`,
  now: i === now,
  /* every other month from the current one: left out where the chart is narrow */
  spare: Math.abs(now - i) % 2 === 1,
  words: `${p.month.replace('-', '.')} ${p.value === null ? '없음' : fullAmount(p.value, unit)}`,
  side:
    n > 4 && i < 2 ? ('right' as const) : n > 4 && i > n - 3 ? ('left' as const) : ('top' as const),
});

export function lineFigure(points: MonthFigure[], unit = '') {
  const n = points.length;
  const now = currentOf(points);
  const lines = axisLines(figuresOf(points));
  const [low, high] = [lines[0]!, lines[lines.length - 1]!];
  const y = (v: number) => tidy(((high - v) / (high - low)) * 100);
  const marks = points.map((p, i) => ({
    ...monthMark(p, i, n, now, unit),
    x: n > 1 ? tidy((i / (n - 1)) * 100) : 100,
    y: p.value === null ? null : y(p.value),
  }));
  let pen = 'M';
  let path = '';
  for (const m of marks) {
    if (m.y !== null) path += `${pen}${m.x} ${m.y}`;
    pen = m.y === null ? 'M' : 'L';
  }
  const last = points[now]?.value;
  return {
    lines: lines.map((v) => ({ y: y(v), words: shortAmount(v, lines[1]! - low) })),
    path,
    marks,
    end: last == null ? undefined : { x: marks[now]!.x, y: y(last), words: shortAmount(last) },
  };
}

export function columnFigure(points: MonthFigure[], scale: Partial<FigureScale> = {}, unit = '') {
  const own = sharedScale(points);
  const min = Math.min(0, scale.min ?? own.min);
  const max = Math.max(0, scale.max ?? own.max);
  const size = max - min || 1;
  const now = currentOf(points);
  const y = (v: number) => tidy(((max - Math.min(max, Math.max(min, v))) / size) * 100);
  const zero = max || min ? y(0) : 100;
  return {
    zero,
    marks: points.map((p, i) => {
      const at = p.value ? y(p.value) : zero;
      return {
        ...monthMark(p, i, points.length, now, unit),
        empty: !p.value,
        below: (p.value ?? 0) < 0,
        top: Math.min(at, zero),
        height: tidy(Math.abs(zero - at)),
      };
    }),
  };
}

/** How far each bar and each mark of the last period runs, against the longest of them all. */
export function rankFigure(rows: { value: number; before?: number }[]) {
  const longest = Math.max(0, ...rows.flatMap((r) => [r.value, r.before ?? 0])) || 1;
  const run = (v: number) => tidy((Math.max(0, v) / longest) * 100);
  return rows.map((r) => ({
    width: run(r.value),
    before: r.before === undefined ? undefined : run(r.before),
  }));
}

/** The share of each part in words, and its step of the ramp: 1 to 4 from strong to pale, 5 white, 6 grey, as which
    every further part is drawn too. */
export function splitFigure(parts: { value: number; tone?: number }[]) {
  const sum = parts.reduce((all, p) => all + Math.max(0, p.value), 0) || 1;
  return parts.map((p, i) => {
    const share = (Math.max(0, p.value) / sum) * 100;
    return {
      share: tidy(share),
      words: share > 0 && share < 0.5 ? '1% 미만' : `${Math.round(share)}%`,
      tone: String(p.tone ?? Math.min(6, i + 1)),
    };
  });
}

/** The arrow keys, Home and End go from mark to mark of a chart, which is one stop of the Tab key. */
export function moveMark(e: {
  key: string;
  target: EventTarget | null;
  currentTarget: EventTarget | null;
  preventDefault(): void;
}): void {
  const marks = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=img]')];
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
