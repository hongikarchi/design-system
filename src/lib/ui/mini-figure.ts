/* mini-figure.ts: where the marks of a `mini-chart` stand and what it says. The registry and the React component draw from
   the same answers. Places are in percent of the picture. No DOM. */
import { fullAmount, type MonthFigure } from './figures';

/** One figure of the row: `month` is `YYYY-MM`, or `YYYY-MM-DD` for a day or the first day of a week; `value` null where
    it is not known, with what is `known` of it. `words` are said of it in place of its time and amount. */
export type MiniPoint = Pick<MonthFigure, 'month' | 'value' | 'known'> & { words?: string };

const places = (n: number) => Number(n.toFixed(2)) || 0;
const timed = (p: MiniPoint) => p.month.replaceAll('-', '.');
const sayOf = (p: MiniPoint, unit: string) =>
  p.words ?? `${timed(p)} ${isKnown(p) ? fullAmount(p.value, unit) : p.known || '모름'}`;
const isKnown = (p: MiniPoint): p is MiniPoint & { value: number } => p.value !== null;

/** The first and the last figure that is known, each with its time, and how many are not: those of which the same is known
    together (3명 미만: 2개). */
function said(points: MiniPoint[], unit: string): string[] {
  const known = points.filter(isKnown);
  const ends = known.length > 1 ? [known[0]!, known.at(-1)!] : known;
  const parted = [...new Set(points.flatMap((p) => (!isKnown(p) && p.known) || []))].map(
    (words) => ({ words, n: points.filter((p) => !isKnown(p) && p.known === words).length }),
  );
  const gaps = points.filter((p) => !isKnown(p) && !p.known).length;
  return [
    ...ends.map((p) => sayOf(p, unit)),
    ...parted.map(({ words, n }) => `${words}: ${n}개`),
    ...(gaps ? [gaps < points.length ? `모르는 값 ${gaps}개` : '모름'] : []),
  ];
}

/** What each point says, its time and its amount, and which is the stop of the Tab key: the last that is known. */
function marksOf(points: MiniPoint[], unit: string) {
  const last = points.map(isKnown).lastIndexOf(true);
  return points.map((p, i) => ({
    key: p.month,
    words: sayOf(p, unit),
    stop: i === (last < 0 ? points.length - 1 : last),
  }));
}

/** A line over its light ground. The picture has no scale, so values that are nearly equal stay nearly level: it shows at
    least a fifth of the greatest amount from foot to head. What is not known parts the line. */
export function miniLine(points: MiniPoint[], unit = '') {
  const values = points.filter(isKnown).map((p) => p.value);
  const [low, high] = values.length ? [Math.min(...values), Math.max(...values)] : [0, 0];
  const size = Math.max(high - low, Math.max(Math.abs(low), Math.abs(high)) / 5) || 1;
  const last = points.map(isKnown).lastIndexOf(true);
  const x = (i: number) => places(points.length > 1 ? (i / (points.length - 1)) * 100 : 100);
  /* the lowest stands over the foot, so that its ground is seen */
  const y = (v: number) => places(45 - ((v - (low + high) / 2) / size) * 90);
  let line = '';
  let ground = '';
  points.forEach((p, i) => {
    if (!isKnown(p)) return;
    const [starts, ends] = [points[i - 1]?.value == null, points[i + 1]?.value == null];
    const at = `${x(i)} ${y(p.value)}`;
    line += starts ? `M${at}${ends ? 'h0' : ''}` : `L${at}`; // one alone is a point: the line's round end draws it
    if (starts && ends) return;
    ground += `${starts ? `M${x(i)} 100L` : 'L'}${at}${ends ? `L${x(i)} 100Z` : ''}`;
  });
  return {
    line,
    ground,
    dot: last < 0 ? undefined : { x: x(last), y: y(points[last]!.value!) },
    marks: marksOf(points, unit).map((m, i) => ({
      ...m,
      at: isKnown(points[i]!) ? { x: x(i), y: y(points[i].value) } : undefined,
    })),
    said: said(points, unit),
  };
}

/** A bar each from a line at zero, up or down. What is not known has no bar; a zero has the least one. */
export function miniBars(points: MiniPoint[], unit = '') {
  const values = points.filter(isKnown).map((p) => p.value);
  const [min, max] = [Math.min(0, ...values), Math.max(0, ...values)];
  const size = max - min || 1;
  const last = points.map(isKnown).lastIndexOf(true);
  return {
    zero: max === min ? 100 : places((max / size) * 100),
    bars: points.map((p, i) => ({
      key: p.month,
      now: i === last,
      below: (p.value ?? 0) < 0,
      unknown: p.value === null,
      run: places((Math.abs(p.value ?? 0) / size) * 100),
    })),
    marks: marksOf(points, unit).map((m) => ({ ...m, at: undefined })),
    said: said(points, unit),
  };
}

/** How many of how many, a square each: in one row up to twelve, in two up to 24, then in three. A part of one is not
    filled. */
export function miniSquares(value: number | null, of: number, unit = '', known = '모름') {
  const filled = Math.min(of, Math.max(0, Math.floor(value ?? 0)));
  return {
    columns: Math.ceil(of / (of <= 12 ? 1 : of <= 24 ? 2 : 3)),
    squares: Array.from({ length: of }, (_, i) => i < filled),
    said: [`${fullAmount(of, unit)} 가운데 ${value === null ? known : fullAmount(value, unit)}`],
  };
}
