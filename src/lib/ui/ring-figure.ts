/* ring-figure.ts: how large the rings of `share-rings` are, how far each is filled, and what they say. The registry and the
   React component draw from the same answers. No DOM. */
import { places } from './dot-figure';
import { fullAmount, unknownWords, type tableFigure, type Unknown } from './figures';
import type { Category } from './react';

/** One group: how many it has, and how many of them it is about; that is `null` where it is not known, with what is
    `known` of it and the `reason`. */
export interface RingGroup extends Unknown {
  name: string;
  of: number;
  value: number | null;
  /** Only the least it can be is known: the count and its share are said as 이상. */
  atLeast?: boolean;
  /** The one or two the title speaks of; the others turn grey. */
  mark?: boolean;
  /** The category it is, by its number: its ring takes the hue. */
  category?: Category;
}
export interface RingsGiven {
  groups: RingGroup[];
  /** What they are counted in (명, 개). */
  unit?: string;
}

/** How wide the ring of the largest group is, and the least in which a share can be read, in rem; small, the share stands
    under it, and the least is what can be seen. */
const SIZES = { m: [8, 3.5], s: [2.75, 1] } as const;
export type RingSize = keyof typeof SIZES;

/** 56%; never 100% or 0% of a group that is not wholly or not at all so. */
function shareOf({ of, value, atLeast }: RingGroup) {
  if (value === null || !of) return undefined;
  const share = (value / of) * 100;
  const least = atLeast && share < 100;
  const [percent, bound] = least
    ? [Math.floor(places(share)), '이상']
    : share > 0 && share < 0.5
      ? [1, '미만']
      : [share > 99 && share < 100 ? 99 : Math.round(share), ''];
  return { at: places(Math.min(100, share)), percent: `${percent}%`, bound };
}
const wordsOf = (g: RingGroup) => {
  const share = shareOf(g);
  return share ? [share.percent, share.bound].filter(Boolean).join(' ') : '–';
};
const amountOf = (g: RingGroup, unit: string) =>
  g.value === null ? unknownWords(g) : fullAmount(g.value, unit) + (g.atLeast ? ' 이상' : '');

export function ringFigure({ groups, unit = '명' }: RingsGiven, size: RingSize = 'm') {
  const [WIDE, LEAST] = SIZES[size];
  const most = Math.max(...groups.map((g) => g.of), 0) || 1;
  const sized = groups.map((g) => ({ g, d: WIDE * Math.sqrt(Math.max(0, g.of) / most) }));
  const marking = groups.some((g) => g.mark);
  const stop = Math.max(
    0,
    groups.findIndex((g) => g.mark),
  );
  const raised = sized.filter(({ d }) => d < LEAST).map(({ g }) => g.name);
  return {
    rings: sized.map(({ g, d }, i) => {
      const count = `${fullAmount(g.of, unit)} 가운데 ${amountOf(g, unit)}`;
      const share = shareOf(g);
      return {
        name: g.name,
        d: places(Math.max(LEAST, d)),
        /* the same as a part of the largest, for rings that grow with their place */
        part: places(Math.max(LEAST, d) / WIDE),
        mark: !!g.mark,
        faded: marking && !g.mark,
        stop: i === stop,
        share,
        /* under a small ring: its share, or what is known in its place */
        brief: share ? wordsOf(g) : amountOf(g, unit),
        unknown: g.value === null,
        category: g.category === undefined ? undefined : String(g.category),
        count,
        said: [g.name, count, ...(share ? [wordsOf(g)] : [])],
      };
    }),
    note: raised.length ? `실제 크기보다 크게 그린 고리: ${raised.join(', ')}` : undefined,
  };
}

/** The same groups as a table. */
export function ringTable({ groups, unit = '명' }: RingsGiven): ReturnType<typeof tableFigure> {
  return {
    heads: ['이름', '모두', '그 가운데', '몫'],
    rows: groups.map((g) => ({
      name: g.name,
      cells: [
        { words: fullAmount(g.of, unit), long: false },
        { words: amountOf(g, unit), long: g.value === null && !!g.reason },
        { words: wordsOf(g), long: false },
      ],
    })),
  };
}
