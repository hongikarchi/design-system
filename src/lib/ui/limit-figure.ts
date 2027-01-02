/* limit-figure.ts: where the dots of `limit-dots` stand along the days, where its limit does, and what they say. The
   registry and the React component draw from the same answers. Places are in percent, from the top left. No DOM. */
import { dayOf, dayWords } from './before-after-figure';
import { apart, leftOut, MANY, places, range, sideOf, sizeOf, sizeWords, tens } from './dot-figure';
import {
  axisLines,
  axisWords,
  fullAmount,
  unknownWords,
  type tableFigure,
  type Unknown,
} from './figures';

/** One time it happened; `null` where its amount is not known, with what is `known` of it and the `reason`. */
export interface LimitTime extends Unknown {
  /** Its day (2026-10-03). */
  date: string;
  /** What it was (정기 점검), where that says more than its day. */
  name?: string;
  value: number | null;
}
export interface LimitGiven {
  times: LimitTime[];
  /** What no time should go `over`, or fall `under`, and what it is called (한도). */
  limit:
    | { over: number; under?: undefined; words: string }
    | { under: number; over?: undefined; words: string };
  unit?: string;
  /** What the times are counted in (번, 건). */
  counted?: string;
}

/** So many that broke the limit have their days beside them; of more each dot says its own. */
const NAMED = 8;
/** How far apart two days under the chart stand at the least, in percent: words of a small card. */
const [NEAR, NEAR_WITH_YEAR] = [20, 30];

/** What both the chart and the table ask: how a day is written, and which times broke the limit. */
function read({ times, limit, unit = '' }: LimitGiven) {
  const dates = times.map((t) => t.date).sort();
  const [first = '', last = ''] = [dates[0], dates.at(-1)];
  const at = limit.over ?? limit.under!;
  const day = dayWords(first, last);
  return {
    first,
    last,
    at,
    day,
    title: (t: LimitTime) => (t.name ? `${t.name} (${day(t.date)})` : day(t.date)),
    broke: (value: number) => (limit.over === undefined ? value < at : value > at),
    line: `${limit.words} ${fullAmount(at, unit)}`,
    beyond: limit.over === undefined ? '아래' : '넘음',
  };
}

export function limitFigure(given: LimitGiven) {
  const { times, limit, unit = '', counted = '번' } = given;
  const { first, last, at, day, title, broke, line, beyond } = read(given);
  const all = times.flatMap((t) => (t.value === null ? [] : [t.value]));
  const most = Math.max(at, ...all);
  const least = Math.min(at, ...all);
  /* there is always some room on the far side of the limit, or one would not see that none is there */
  const room = (most - least || Math.abs(at) || 1) / 20;
  const lines = axisLines([...all, at, at + (limit.over === undefined ? -room : room)]);
  const y = (v: number) => places(((lines.at(-1)! - v) / (lines.at(-1)! - lines[0]!)) * 100);
  const [from, to] = [dayOf(first), dayOf(last)];
  const x = (date: string) => places(to > from ? ((dayOf(date) - from) / (to - from)) * 100 : 50);

  const known = times.flatMap(({ value, ...t }) =>
    value === null
      ? []
      : [{ title: title(t as LimitTime), date: t.date, value, x: x(t.date), y: y(value) }],
  );
  const over = known.filter((t) => broke(t.value));
  const within = known.filter((t) => !broke(t.value));
  const many = known.length > MANY;
  /* what the chart is about is never put together: a dot over the limit is one time */
  const groups = [
    ...(many ? tens(within, (t) => [t.x, t.y]) : within.map((t) => [t])),
    ...over.map((t) => [t]),
  ];
  const mean = (values: number[]) => places(values.reduce((a, b) => a + b, 0) / values.length);
  const dots = groups
    .map((group) => {
      const mark = broke(group[0]!.value);
      const name = group.length > 1 ? `${group.length}${counted}` : group[0]!.title;
      const amount = range(
        group.map((t) => t.value),
        unit,
      );
      const said = [name, amount, ...(mark ? [`${limit.words} ${beyond}`] : [])];
      return {
        x: mean(group.map((t) => t.x)),
        y: mean(group.map((t) => t.y)),
        size: mark ? 'one' : sizeOf(group.length, many),
        mark,
        faded: !mark,
        label: mark && over.length <= NAMED ? day(group[0]!.date) : undefined,
        words: said.join(', '),
        tip: said.join('\n'),
      };
    })
    .sort((a, b) => a.x - b.x || a.y - b.y);
  const moved = apart(dots);

  const ticks = first ? [{ at: x(first), words: day(first) }] : [];
  const near = first.slice(0, 4) === last.slice(0, 4) ? NEAR : NEAR_WITH_YEAR;
  const month = new Date(first.slice(0, 7) || 0);
  for (month.setUTCMonth(month.getUTCMonth() + 1); dayOf(last) > +month / 864e5;) {
    const date = month.toISOString().slice(0, 10);
    if (x(date) - ticks.at(-1)!.at >= near && 100 - x(date) >= near)
      ticks.push({ at: x(date), words: day(date) });
    month.setUTCMonth(month.getUTCMonth() + 1);
  }
  if (last !== first) ticks.push({ at: 100, words: day(last) });

  return {
    lines: lines.map((v) => ({ at: y(v), words: axisWords(lines).line(v) })),
    ticks,
    limit: { y: y(at), words: limit.words, amount: fullAmount(at, unit), said: line },
    dots: dots.map((d, i) => ({ ...d, ...moved[i]!, side: sideOf(d.x), stop: i === 0 })),
    sizes: [
      {
        size: 'over',
        words: `${line} ${beyond}: ${over.length ? `${over.length}${counted}` : '없음'}`,
      },
      ...sizeWords(
        dots.filter((d) => d.faded),
        counted,
      ),
    ],
    missing: leftOut(
      times.filter((t) => t.value === null).map((t) => ({ ...t, name: title(t) })),
      counted,
    ),
  };
}

/** Every time in full, and how many broke the limit at its foot. */
export function limitTable(given: LimitGiven): ReturnType<typeof tableFigure> {
  const { times, limit, unit = '', counted = '번' } = given;
  const { title, broke, line, beyond } = read(given);
  const cell = (words: string, long = false) => ({ words, long });
  return {
    heads: ['때', '값'],
    rows: [
      ...times.map((t) => ({
        name: title(t),
        cells: [
          t.value === null
            ? cell(unknownWords(t), !!t.reason)
            : cell(
                fullAmount(t.value, unit) + (broke(t.value) ? ` (${limit.words} ${beyond})` : ''),
              ),
        ],
      })),
      {
        name: `${line} ${beyond}`,
        cells: [
          cell(`${times.filter((t) => t.value !== null && broke(t.value)).length}${counted}`),
        ],
      },
    ],
  };
}
