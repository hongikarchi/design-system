/* count-figure.ts: the dots of `count-dots`, one a person or a thing, and what each group says. The registry and the React
   component draw from the same answers. No DOM. */
import { MANY } from './dot-figure';
import { fullAmount, unknownWords, type tableFigure, type Unknown } from './figures';
import type { Category } from './react';

/** One group: its name and how many they are; `null` where it is not known, with what is `known` of it and the `reason`. */
export interface CountGroup extends Unknown {
  name: string;
  value: number | null;
  /** Only the least it can be is known: said as 이상. */
  atLeast?: boolean;
  /** How it differs from another time, in the page's words (지난달보다 6명 많음). */
  change?: string;
  /** They dropped out (취소한 사람): a cross each in place of a dot. */
  crossed?: boolean;
  /** The category it is, by its number: its dots take the hue. */
  category?: Category;
}
export interface CountGiven {
  groups: CountGroup[];
  /** What they are counted in (명, 개). */
  unit?: string;
  /** How many one dot stands for. With 1 up to 150 are drawn one by one; where more dots than that would be drawn, or
      with nothing given, the chart chooses. */
  per?: number;
}

/** More dots than this nobody tells apart, even where a page asks for them. */
const MOST = 150;
/** How many a dot stands for: what the page gives, else 1, then 10, 50, 100, 500 and so on, until there are few enough to
    be counted. */
function stepOf(all: number, per = 0): number {
  if (per > 0 && all / per <= MOST) return per;
  for (let ten = 10, step = 1; ; ten *= 10)
    for (const next of [ten, ten * 5]) {
      if (all / step <= MANY) return step;
      step = next;
    }
}
const amountOf = (g: CountGroup, unit: string) =>
  g.value === null ? unknownWords(g) : fullAmount(g.value, unit) + (g.atLeast ? ' 이상' : '');

export function countFigure({ groups, unit = '명', per }: CountGiven) {
  const step = stepOf(
    groups.reduce((all, g) => all + (g.value ?? 0), 0),
    per,
  );
  const rows = groups.map((g) => {
    const value = g.value ?? 0;
    const whole = Math.floor(value / step);
    const rest = value > whole * step;
    const dots = Array.from({ length: whole + (rest ? 1 : 0) }, (_, i) =>
      i < whole ? ('whole' as const) : ('rest' as const),
    );
    const amount = amountOf(g, unit);
    return {
      name: g.name,
      amount,
      unknown: g.value === null,
      change: g.change,
      crossed: !!g.crossed,
      category: g.category === undefined ? undefined : String(g.category),
      rest,
      /* in fives: read without counting */
      fives: Array.from({ length: Math.ceil(dots.length / 5) }, (_, i) =>
        dots.slice(i * 5, i * 5 + 5),
      ),
      said: [`${g.name} ${amount}`, ...(g.change ? [g.change] : [])],
    };
  });
  const one = fullAmount(step, unit);
  return {
    rows,
    /* how many fives the longest group has */
    most: Math.max(1, ...rows.map((r) => r.fives.length)),
    note:
      step > 1
        ? `점 하나가 ${one}${rows.some((r) => r.rest) ? `, 작은 점은 ${one}보다 적음` : ''}`
        : undefined,
  };
}

/** The same counts as a table, with what has changed where a group says it. */
export function countTable({ groups, unit = '명' }: CountGiven): ReturnType<typeof tableFigure> {
  const changes = groups.some((g) => g.change);
  return {
    heads: ['이름', '수', ...(changes ? ['달라진 만큼'] : [])],
    rows: groups.map((g) => ({
      name: g.name,
      cells: [
        { words: amountOf(g, unit), long: g.value === null && !!g.reason },
        ...(changes ? [{ words: g.change ?? '', long: true }] : []),
      ],
    })),
  };
}
