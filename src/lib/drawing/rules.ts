/* rules.ts: the office's rules for leaders and dimensions (user, 2026-12-14; docs/drawing.md, "Leaders and
   dimensions"), as pure functions: what draws a leader or a chain, and what checks one. Lengths are paper mm, dimension
   values model mm. Nothing here touches the page, so the tests and the scripts call it directly.

     bend(at, to, side)       the line of a leader: 45 degrees from the thing, then level to its words
     checkLeaders(leaders)    what is wrong with the leaders of one drawing, in words; [] when nothing is
     chain(points, step)      the figures of a chain and its total, rounded so that they add up
     checkChain(c)            what is wrong with a chain, in words; [] when nothing is */

export type Point = [number, number];
/** start: the words run on to the right of the shelf's end; end: to the left of it */
export type Side = 'start' | 'end';

/** One leader as drawn: from the thing to the end of the level shelf, where the words stand. */
export interface Leader {
  name: string;
  points: Point[];
  side: Side;
}
/** One chain as printed. total is the figure of the whole run, where one is printed. */
export interface Chain {
  values: number[];
  total?: number;
  scale: number;
  /** figures printed as they are, off the step: a minimum set by law is never rounded up */
  exact?: number[];
}

/** the least length of the level piece beside the words, mm */
export const SHELF = 3;
/** figures go in steps of this many mm, except on details */
export const STEP = 10;
/** details print the true mm: this scale and larger ones (1/20, 1/10, 1/5) */
export const DETAIL = 20;

const NEAR = 0.01;
const near = (a: number, b: number): boolean => Math.abs(a - b) < NEAR;

/** A leader's line: 45 degrees from the thing, then level. Where the words stand too high or too low for that, an
    upright piece comes first; on one height the line is straight. */
export function bend(at: Point, to: Point, side: Side = 'start'): Point[] {
  const [x0, y0] = at;
  const [x1, y1] = to;
  const k = side === 'start' ? 1 : -1;
  const run = (x1 - x0) * k;
  const rise = Math.abs(y1 - y0);
  if (run < SHELF) throw new Error('the words stand too near the thing for a leader');
  if (near(rise, 0)) return [at, to];
  const d = Math.min(rise, run - SHELF);
  const way = Math.sign(y1 - y0);
  const line: Point[] = [at];
  if (!near(rise, d)) line.push([x0, y1 - way * d]);
  if (!near(d, 0)) line.push([x0 + k * d, y1]);
  line.push(to);
  return line;
}

const turn = (a: Point, b: Point, c: Point): number =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const spans = (a: number, b: number, c: number, d: number): boolean =>
  Math.max(Math.min(a, b), Math.min(c, d)) <= Math.min(Math.max(a, b), Math.max(c, d)) + 1e-9;

/** Whether two lines cross, touch or lie on each other. */
export function crosses(p: Point[], q: Point[]): boolean {
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1]!, p[i]!];
    for (let j = 1; j < q.length; j++) {
      const [c, d] = [q[j - 1]!, q[j]!];
      if (
        turn(a, b, c) * turn(a, b, d) <= 1e-9 &&
        turn(c, d, a) * turn(c, d, b) <= 1e-9 &&
        spans(a[0], b[0], c[0], d[0]) &&
        spans(a[1], b[1], c[1], d[1])
      )
        return true;
    }
  }
  return false;
}

/** Every piece level, upright or at 45 degrees; the last one level; no two leaders cross; the words of one side in one
    column, at even steps. */
export function checkLeaders(leaders: Leader[]): string[] {
  const bad: string[] = [];
  leaders.forEach(({ name, points }, i) => {
    for (let k = 1; k < points.length; k++) {
      const dx = Math.abs(points[k]![0] - points[k - 1]![0]);
      const dy = Math.abs(points[k]![1] - points[k - 1]![1]);
      if (!near(dx, 0) && !near(dy, 0) && !near(dx, dy))
        bad.push(`${name}: ${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)} degrees, not 45`);
    }
    const [a, b] = points.slice(-2);
    if (!a || !b || !near(a[1], b[1])) bad.push(`${name}: the piece beside its words is not level`);
    for (const other of leaders.slice(0, i))
      if (crosses(points, other.points)) bad.push(`${name} crosses ${other.name}`);
  });
  for (const side of ['start', 'end'] as const) {
    const ends = leaders.filter((l) => l.side === side).map((l) => l.points.at(-1)!);
    if (ends.some((e) => !near(e[0], ends[0]![0])))
      bad.push(`the words on the side "${side}" do not stand in one column`);
    const ys = ends.map((e) => e[1]).sort((a, b) => a - b);
    const steps = ys.slice(1).map((y, i) => y - ys[i]!);
    if (steps.some((s) => !near(s, steps[0]!)))
      bad.push(`the words on the side "${side}" are not evenly spaced`);
  }
  return bad;
}

/** The figures of a chain through points in model mm. The places are rounded, not the lengths between them, so the
    figures always add up to the total. step 1 on a detail. */
export function chain(points: number[], step = STEP): { values: number[]; total: number } {
  const at = points.map((p) => Math.round(p / step) * step);
  return { values: at.slice(1).map((p, i) => p - at[i]!), total: at.at(-1)! - at[0]! };
}

/** The figures add up to the total and go in steps of 10 mm; a detail prints the true mm. */
export function checkChain({ values, total, scale, exact = [] }: Chain): string[] {
  const bad: string[] = [];
  const sum = values.reduce((a, b) => a + b, 0);
  if (total !== undefined && !near(sum, total))
    bad.push(`the figures add up to ${sum}, the total says ${total}`);
  if (scale > DETAIL)
    for (const v of [...values, ...(total === undefined ? [] : [total])])
      if (v % STEP !== 0 && !exact.includes(v)) bad.push(`${v} is not in steps of ${STEP} mm`);
  return bad;
}
