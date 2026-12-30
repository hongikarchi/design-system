/* schedule.ts: where the bars, the days and the free days of a schedule stand (the part `schedule-bars`), in percent of
   its width. Days are `YYYY-MM-DD`. Counted in UTC, so a day is a day long in a week in which the clock changes. No DOM. */

const DAY = 86400000;
const at = (s: string): number => Date.parse(`${s}T00:00:00Z`) / DAY;
const day = (n: number): string => new Date(n * DAY).toISOString().slice(0, 10);

/** The days a schedule shows, both ends included. */
export interface ScheduleSpan {
  from: string;
  to: string;
}
/** One mark of the axis. `month` is the first of a month, `today` today; a day or a month beside today's gives way to
    it. A month is `close` where only a wide axis has room for both. */
export interface AxisMark {
  x: number;
  words: string;
  kind: 'month' | 'day' | 'today';
  close?: true;
  /** The least width of the axis on which it stands clear of the marks that matter more and a month ends inside it, in em of the axis's words; on a
      narrower one it is not shown (date.css). */
  need: number;
}

/** From the first of today's month to two weeks past the last end, where the caller does not say. */
export const spanOf = (
  ends: string[],
  { from, to, today }: { from?: string; to?: string; today: string },
): ScheduleSpan => ({
  from: from ?? `${today.slice(0, 7)}-01`,
  to: to ?? day(Math.max(at(today), ...ends.map(at)) + 13),
});

/** How far a day is from the left edge; `whole` is its end, `half` its middle. */
export const place = ({ from, to }: ScheduleSpan, s: string, part: 0 | 0.5 | 1 = 0): number =>
  ((at(s) - at(from) + part) / (at(to) - at(from) + 1)) * 100;

/** A bar from the start of its first day to the end of its last, held inside what is shown; `cut` when it began before. */
export const barPlace = (span: ScheduleSpan, start: string, end: string) => {
  const x = Math.min(100, Math.max(0, place(span, start)));
  const e = Math.min(100, Math.max(x, place(span, end, 1)));
  return { x, w: e - x, cut: at(start) < at(span.from) };
};

/** Where the date of a bar stands: after its end, before its start where the end leaves no room, on a line of its
    own below a bar that leaves none on either side, so that it never covers the bar; `signed` when the sign of a day
    that is over stands before it. `x` is the edge it hangs on. The room is that of a date in a lane of 25rem; a narrow
    place keeps 2rem free beside its lanes (date.css). */
export const dateSide = ({ x, w }: { x: number; w: number }, signed = false) =>
  x + w <= (signed ? 76 : 80)
    ? ({ side: 'after', x: x + w } as const)
    : x >= (signed ? 32 : 28)
      ? ({ side: 'before', x } as const)
      : ({ side: 'below', x: x + w } as const);

/** Where the name of each event stands, from their places in order: after its dot, before it where the next one is near, or
    only read where both are; `room` is what it may take of the way to the dot beside it, in percent of the lane, half of it
    where the name of that one stands there too. */
export const eventNames = (xs: number[]) => {
  const gap = (i: number) => (xs[i] ?? 100) - (xs[i - 1] ?? 0);
  const words = xs.map((_, i) => (gap(i + 1) > 14 ? 'after' : gap(i) > 14 ? 'before' : 'none'));
  return words.map((side, i) => {
    const [way, shared] =
      side === 'before'
        ? [gap(i), words[i - 1] === 'after']
        : [gap(i + 1), words[i + 1] === 'before'];
    return { words: side, room: shared ? way / 2 : way };
  });
};

/** How far the words of a mark reach to the left and to the right of its place, in em, each with a little air. */
const REACH = { month: [0, 4.4], day: [0.85, 0.85], today: [1.5, 1.5] } as const;
/** Today matters most, then the months, then the 15th, then the 8th and the 22nd; of the same kind the earlier one. A
    mark waits for the width at which it is clear of each of those before it, but for one that is itself only shown on
    an axis wide enough for both. A month also waits for room for its words before the end of the axis; a day may stand
    over the end by half its width. */
const withNeeds = (marks: Omit<AxisMark, 'need'>[]): AxisMark[] => {
  const rank = (m: Omit<AxisMark, 'need'>) =>
    m.kind === 'today' ? 0 : m.kind === 'month' ? 1 : m.words === '15' ? 2 : 3;
  const out = marks.map((m) => ({ ...m, need: 0 }));
  const set: AxisMark[] = [];
  for (const m of [...out].sort((a, b) => rank(a) - rank(b) || a.x - b.x)) {
    if (m.kind === 'month') m.need = Math.ceil((REACH.month[1] / (100 - m.x)) * 1000) / 10;
    for (const other of set) {
      const [a, b] = m.x < other.x ? [m, other] : [other, m];
      const clear = ((REACH[a.kind][1] + REACH[b.kind][0]) / (b.x - a.x)) * 100;
      if (clear > other.need) m.need = Math.max(m.need, Math.ceil(clear * 10) / 10);
    }
    set.push(m);
  }
  return out;
};

/** The first of each month with its year (2027.01), the 8th, 15th and 22nd, and today. */
export const axisMarks = (span: ScheduleSpan, today: string): AxisMark[] => {
  const out: Omit<AxisMark, 'need'>[] = [];
  const now = at(today);
  for (let n = at(span.from); n <= at(span.to); n++) {
    const s = day(n);
    const d = s.slice(8);
    if (n === now) out.push({ x: place(span, s, 0.5), words: d, kind: 'today' });
    else if (d === '01') {
      const after = now - n;
      if (after >= -2 && after <= 6) continue;
      out.push({
        x: place(span, s),
        words: s.slice(0, 7).replace('-', '.'),
        kind: 'month',
        ...(after >= -4 && after <= 12 ? { close: true as const } : {}),
      });
    } else if (['08', '15', '22'].includes(d) && Math.abs(n - now) > 2)
      out.push({ x: place(span, s, 0.5), words: d, kind: 'day' });
  }
  return withNeeds(out);
};

/** The weekends shown, each from its Saturday to the end of its Sunday. */
export const weekends = (span: ScheduleSpan): { x: number; w: number }[] => {
  const out: { x: number; w: number }[] = [];
  const u = place(span, span.from, 1);
  for (let n = at(span.from); n <= at(span.to); n++) {
    const wd = new Date(n * DAY).getUTCDay();
    if (wd === 6) out.push({ x: (n - at(span.from)) * u, w: Math.min(2, at(span.to) - n + 1) * u });
    else if (wd === 0 && n === at(span.from)) out.push({ x: 0, w: u });
  }
  return out;
};
