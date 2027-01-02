/* flow-figure.ts: how thick the body of `step-flow` is at each step, where it is broken, and what the steps and the
   pieces between them say. The registry and the React component draw from the same answers. Thickness is in percent of
   the room across the body, and is the count: never eased. No DOM. */
import { fullAmount, unknownWords, wideOf, type Unknown } from './figures';
import { drawnWide, inTwoLines } from './named-columns-figure';
import type { Category } from './react';

/** One step: how many came so far. */
export interface FlowStep extends Unknown {
  name: string;
  /** How many; `null` where it is not known, with what is `known` of it or the `reason`, in a word or two. Zero is a real count. */
  value: number | null;
  /** After its count, where that is another one than the chart's (신청 320건, then 명). */
  unit?: string;
  /** The count is a lower bound: it says 이상, and the share out of it 이하. */
  atLeast?: boolean;
  /** It does not follow from the step before: others are counted, or from another source. No share between the two and no
      body; the shares after it are of this one. */
  apart?: boolean;
  /** The page's own words between the step before and this one, in the place of the share (평균 3일). The share is still
      said on hover and in the table. */
  words?: string;
  /** The hue of its bar, the same as in the other charts; ink without one. */
  category?: Category;
}
export interface FlowGiven {
  /** Two to ten, in order. */
  steps: FlowStep[];
  /** After the count (명, 건). */
  unit?: string;
  /** Mark the piece where the largest share is lost. Left unmarked where a share is not known for certain, or where the
      next largest loss is less than ten points away. */
  markWeakest?: boolean;
  /** Every share to one decimal (36.9%), where whole numbers say too little. */
  digits?: 1;
}

/** The first step is broken when every later one is under this much of it: at the chart's own height such a step is
    thinner than a line of its words (16 of 160), and the one after it a hairline. */
export const BREAK = 0.1;
/** How thick the largest later step is beside a broken first one. */
const AFTER = 60;
/** The least that can be seen, about 3 of 160. Only zero is less. */
const LEAST = 2;
/** How many points of a hundred part the largest loss from the next one. */
const CLEAR = 10;

const LOWEST = '가장 낮음';

const places = (n: number) => Number(n.toFixed(2)) || 0;
type Known = FlowStep & { value: number };
const known = (s?: FlowStep): s is Known => !!s && s.value !== null;

/** How much of `from` went on to `to`. `null` where that cannot be said: one is not known, `from` is zero, or the two
    bounds leave it open. */
function shareOf(from?: FlowStep, to?: FlowStep, digits?: 1) {
  if (!known(from) || !known(to)) return null;
  const grew = to.value > from.value;
  if (from.atLeast && (to.atLeast || grew)) return null;
  if (grew) return { part: 100, bound: '', words: '늘어남' };
  if (!from.value) return null;
  const part = (to.value / from.value) * 100;
  const whole = part >= 10 && Math.round(part) < 100;
  const tenths = Math.min(99.9, Number(part.toFixed(1)));
  const number =
    part > 0 && part < 0.1
      ? '0.1% 미만'
      : `${part >= 100 ? 100 : digits && part ? tenths.toFixed(1) : whole ? Math.round(part) : tenths}%`;
  const bound = from.atLeast ? ' 이하' : to.atLeast ? ' 이상' : '';
  return { part, bound, words: number.endsWith('미만') ? number : number + bound };
}

const countWords = (s: FlowStep, unit: string) =>
  known(s)
    ? fullAmount(s.value, s.unit ?? unit) + (s.atLeast ? ' 이상' : '')
    : s.known || s.reason || '모름';

/** Where the run of steps that `i` belongs to begins. */
const startOf = (steps: FlowStep[], i: number): number =>
  i > 0 && !steps[i]!.apart ? startOf(steps, i - 1) : Math.max(0, i);
/** Between two steps that have nothing to do with each other. */
const APART = '따로 셈';

/** What a step says in full: its count, and what of the step before and of the first one it is. */
function said(steps: FlowStep[], i: number, unit: string, digits?: 1): string[] {
  const start = startOf(steps, i);
  const step = steps[i]!;
  const before = i > start ? steps[i - 1] : undefined;
  const lines = [
    known(step) ? `${step.name} ${countWords(step, unit)}` : `${step.name} ${unknownWords(step)}`,
  ];
  const share = shareOf(before, step, digits);
  if (i && step.words) lines.push(step.words);
  if (share && known(before) && known(step)) {
    const by = step.value - before.value;
    if (by <= 0) lines.push(`앞 단계의 ${share.words}`);
    /* no difference between 건 and 명 */
    if (by && (step.unit ?? unit) === (before.unit ?? unit)) lines.push(`${fullAmount(Math.abs(by), step.unit ?? unit)}${share.bound && ' 이상'} ${by < 0 ? '줄어듦' : '늘어남'}`); // prettier-ignore
  }
  const all = i > start + 1 ? shareOf(steps[start], step, digits) : null;
  /* after a step counted apart, the first is that one, by its name */
  const first = start ? steps[start]!.name : '처음';
  if (all) lines.push(all.words === '늘어남' ? `${first}보다 많음` : `${first}의 ${all.words}`);
  if (i && start === i) lines.push('앞 단계와 따로 셈');
  return lines;
}

/** Which piece loses the largest share, when that is certain and plain; otherwise -1. */
function weakest(given: ReturnType<typeof shareOf>[], steps: FlowStep[]): number {
  const shares = given.map((s, i) => ({ s, i })).filter(({ i }) => !steps[i + 1]!.apart);
  if (shares.length < 2 || shares.some(({ s }) => !s)) return -1;
  const order = shares.map(({ s, i }) => ({ ...s!, i })).sort((a, b) => a.part - b.part);
  const [low, ...others] = order;
  const certain = low!.bound !== ' 이상' && others.every((s) => s.bound !== ' 이하');
  return certain && others[0]!.part - low!.part >= CLEAR ? low!.i : -1;
}

/** A piece of the body from one step to the next, in a box of 100 by 100 along the flow: level where it meets a step. */
const side = (a: number, b: number, up: 1 | -1) => {
  const [from, to] = [50 - (up * a) / 2, 50 - (up * b) / 2].map(places);
  return { from, to, path: `M0 ${from}C50 ${from} 50 ${to} 100 ${to}` };
};
const TEAR = Array.from({ length: 9 }, (_, i) => `${i ? 'L' : 'M'}${i % 2 ? 56 : 44} ${places(i * 12.5)}`).join(''); // prettier-ignore

function piece(a: number, b: number, broken: boolean) {
  if (broken) {
    const edge = (at: number, x1: number, x2: number) => `M${x1} ${places(at)}H${x2}`;
    const rest = [50 - b / 2, 50 + b / 2];
    return {
      shape: `M0 0H50V100H0ZM50 ${places(rest[0]!)}H100V${places(rest[1]!)}H50Z`,
      edges: [edge(0, 0, 50), edge(100, 0, 50), ...rest.map((y) => edge(y, 50, 100))].join(''),
      tear: TEAR,
    };
  }
  const [top, foot] = [side(a, b, 1), side(a, b, -1)];
  return {
    shape: `${top.path}V${foot.to}C50 ${foot.to} 50 ${foot.from} 0 ${foot.from}Z`,
    edges: top.path + foot.path,
    tear: '',
  };
}

export function flowFigure({ steps, unit = '', markWeakest = false, digits }: FlowGiven) {
  const counts = steps.map((s) => (known(s) ? Math.max(0, s.value) : null));
  const later = Math.max(0, ...counts.slice(1).map((n) => n ?? 0));
  const broken = !steps[1]?.apart && counts[0] !== null && later > 0 && later < counts[0]! * BREAK;
  const scale = broken ? AFTER / later : 100 / (Math.max(later, counts[0] ?? 0) || 1);
  const thick = counts.map((n, i) =>
    n === null ? null : n && Math.max(LEAST, broken && !i ? 100 : n * scale),
  );
  /* across a step that is not known the dashed edges go straight from the one before it to the one after. What stands
     before a break is no measure for them. */
  const at = (i: number): number => {
    if (thick[i] !== null) return thick[i]!;
    const start = startOf(steps, i);
    const end = steps.findIndex((s, k) => k > i && s.apart);
    const to = thick.findIndex((t, k) => k > i && t !== null && (end < 0 || k < end));
    let from = i - 1;
    while (from >= start && (thick[from] === null || (broken && !from))) from--;
    if (from < start) from = -1;
    if (from < 0 || to < 0) return thick[Math.max(from, to)] ?? AFTER;
    return thick[from]! + ((thick[to]! - thick[from]!) * (i - from)) / (to - from);
  };
  const shares = steps.slice(1).map((s, i) => (s.apart ? null : shareOf(steps[i], s, digits)));
  const marked = markWeakest ? weakest(shares, steps) : -1;
  const pieces = steps.slice(1).map((s, i) => ({
    key: i,
    apart: !!s.apart,
    ...piece(at(i), at(i + 1), broken && !i),
    unknown: counts[i] === null || counts[i + 1] === null,
    share: s.words ?? (s.apart ? APART : (shares[i]?.words ?? '')),
    own: !!s.words,
    /* beside the page's own words it would say something of them */
    lowest: marked === i && !s.words ? LOWEST : undefined,
  }));
  const twoLines = (words: string) => inTwoLines(words.split(/(?<= )/), drawnWide);
  const widest = (wide: number[]) => Number((Math.max(0, ...wide) + 0.3).toFixed(2));
  const counted = steps.map((s) => countWords(s, unit));
  return {
    broken,
    /* how wide the words of a step are at most, in letters: as long as it has that room it runs across */
    vars: {
      '--_name': widest(steps.map((s) => twoLines(s.name))),
      '--_count': widest(counted.map(twoLines)),
      '--_share': widest(pieces.flatMap((p) => [p.own ? twoLines(p.share) : wideOf(p.share), wideOf(p.lowest ?? '')])), // prettier-ignore
    },
    steps: steps.map((s, i) => {
      const lines = said(steps, i, unit, digits);
      if (marked === i - 1 && i) lines.push('가장 많이 잃은 곳');
      return {
        key: i,
        name: s.name,
        count: counted[i]!,
        category: s.category,
        unknown: !known(s),
        /* nothing stands where the count is zero or not known */
        thick: counts[i] ? places(thick[i]!) : null,
        unmeasured: broken && !i,
        words: lines.join(', '),
        tip: lines.join('\n'),
      };
    }),
    pieces,
  };
}

/** Of the step before, and of the first of its run, which is named where it is not the first of all. */
function sharesOf(steps: FlowStep[], i: number, digits?: 1): [string, string] {
  const start = startOf(steps, i);
  if (i === start) return [i ? APART : '', ''];
  const all = shareOf(steps[start], steps[i], digits)?.words ?? '';
  return [
    shareOf(steps[i - 1], steps[i], digits)?.words ?? '',
    start && all ? `${steps[start]!.name} 대비 ${all}` : all,
  ];
}

/** The same figures as a table: the count, and what of the step before and of the first one it is. */
export function flowTable({ steps, unit = '', digits }: FlowGiven) {
  return {
    heads: ['단계', '수', '앞 단계 대비', '처음 대비'],
    rows: steps.map((s, i) => ({
      name: s.name,
      cells: [
        {
          words: known(s) ? countWords(s, unit) : unknownWords(s),
          long: !known(s) && !!s.reason,
        },
        ...sharesOf(steps, i, digits).map((words, k) => ({
          words: k || !i || !s.words ? words : words ? `${words} (${s.words})` : s.words,
          long: !k && !!i && !!s.words,
        })),
      ],
    })),
  };
}
