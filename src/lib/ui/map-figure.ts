/* map-figure.ts: where the dots of a `dot-map` stand, which of them are named, and what they say. The registry and the React
   component draw from the same answers. Places are in percent of the plot, from the top left. No DOM. */
import {
  apart,
  areas,
  leftOut,
  MANY,
  median,
  places,
  range,
  sideOf,
  sizeOf,
  sizeWords,
  tens,
} from './dot-figure';
import {
  axisLines,
  axisWords,
  fullAmount,
  unknownNote,
  unknownWords,
  type tableFigure,
  type Unknown,
} from './figures';
import type { Category } from './react';

/** One thing: its name and its two amounts, and a third with `size` of the chart; `null` where one is not known, with what is
    `known` of it and the `reason`. */
export interface MapDot extends Unknown {
  name: string;
  x: number | null;
  y: number | null;
  size?: number | null;
  /** Named whatever the number of dots, and drawn stronger than the others. */
  mark?: boolean;
  /** Its amounts are known but not to be relied on, and the `reason` says why (세 건뿐): a ring with a broken edge. */
  unsure?: boolean;
  /** The category it is, by its number: its dot takes the hue. What the hues are the page says, in its words. */
  category?: Category;
}
/** What is measured along an axis. */
export interface MapAxis {
  name: string;
  /** After the amount in full (원, 회). */
  unit?: string;
  /** Its scale has zero in it, for an amount whose size is asked and not only its order. */
  zero?: boolean;
}
/** What a quarter is called, and with a `category` the hue of its light ground. */
export type MapQuarter = string | { words: string; category?: Category };
/** What lying in each quarter means, in a few words (많이 팔리고 많이 남음). */
export interface MapQuarters {
  topLeft: MapQuarter;
  topRight: MapQuarter;
  bottomLeft: MapQuarter;
  bottomRight: MapQuarter;
}
export interface MapGiven {
  dots: MapDot[];
  x: MapAxis;
  y: MapAxis;
  /** A third amount, `size` of every dot, as its area. Such dots never stand for ten. */
  size?: MapAxis;
  /** The names of the four quarters. Two lines part them. */
  quarters?: MapQuarters;
  /** Where the two lines stand; without an amount, at the middle value of the dots. */
  split?: { x?: number; y?: number };
  /** Expected (`x`) against actual (`y`), in one unit: one scale on both axes and a line where both are equal. The words
      for the side over the line and the side under it; `true`: 생각보다 많음, 생각보다 적음. */
  equal?: boolean | { over: string; under: string };
  /** What the things are counted in (곳, 명). */
  counted?: string;
}

/** Up to so many dots all have their names. */
const NAMED = 8;
const quarterWords = (q: MapQuarter) => (typeof q === 'string' ? q : q.words);
/** Each quarter with its edge and its side. */
const QUARTERS = [
  ['topLeft', 'top', 'left'],
  ['topRight', 'top', 'right'],
  ['bottomLeft', 'bottom', 'left'],
  ['bottomRight', 'bottom', 'right'],
] as const;
type Known = MapDot & { x: number; y: number };
const UNSURE = '확실하지 않음';
const unsureWords = (d: MapDot) => [UNSURE, unknownNote(d)].filter(Boolean).join(', ');

export function mapFigure({ dots, x, y, size, quarters, split, equal, counted = '개' }: MapGiven) {
  const whole = (d: MapDot): d is Known =>
    d.x !== null && d.y !== null && (!size || typeof d.size === 'number');
  const known = dots.filter(whole);
  const area =
    size &&
    areas(
      known.map((d) => d.size!),
      size.name,
      size.unit,
    );
  const sides =
    equal === true ? { over: '생각보다 많음', under: '생각보다 적음' } : equal || undefined;
  const parted = !sides && !!(quarters || split);
  const at = {
    x: split?.x ?? median(known.map((d) => d.x)),
    y: split?.y ?? median(known.map((d) => d.y)),
  };
  const [xs, ys] = [known.map((d) => d.x), known.map((d) => d.y)];
  const own = (all: number[], line: number, axis: MapAxis) =>
    axisLines([...all, ...(parted ? [line] : []), ...(axis.zero ? [0] : [])], 5);
  const both = [...xs, ...ys, ...(x.zero || y.zero ? [0] : [])];
  const [xLines, yLines] = sides
    ? [axisLines(both, 5), axisLines(both, 5)]
    : [own(xs, at.x, x), own(ys, at.y, y)];
  const on = (lines: number[], v: number) => ((v - lines[0]!) / (lines.at(-1)! - lines[0]!)) * 100;
  const [px, py] = [
    (v: number) => places(on(xLines, v)),
    (v: number) => places(100 - on(yLines, v)),
  ];
  const ticks = (lines: number[], place: (v: number) => number) =>
    lines.map((v) => ({ at: place(v), words: axisWords(lines).line(v) }));

  /* an amount on a line is over it, or right of it */
  const fieldOf = (d: Known) => {
    if (sides) return d.y > d.x ? sides.over : d.y < d.x ? sides.under : '같음';
    if (!parted) return '';
    const side = d.x >= at.x ? 'Right' : 'Left';
    return quarterWords(quarters?.[`${d.y >= at.y ? 'top' : 'bottom'}${side}`] ?? '');
  };
  const marking = known.some((d) => d.mark);
  /* tens never reach over a line: a dot says on which side all of its things are; and they are of one category */
  const kindOf = (d: Known) => `${fieldOf(d)} ${d.category ?? ''}`;
  const kinds = [...new Set(known.map(kindOf))];
  const inTens = known.length > MANY && !size;
  const alone = (d: Known) => !!(d.mark || d.unsure);
  const groups = inTens
    ? [
        ...known.filter(alone).map((d) => [d]),
        ...kinds.flatMap((kind) =>
          tens(
            known.filter((d) => !alone(d) && kindOf(d) === kind),
            (d) => [px(d.x), py(d.y)],
          ),
        ),
      ]
    : known.map((d) => [d]);
  const mean = (all: number[]) => all.reduce((sum, v) => sum + v, 0) / all.length;
  const drawn = groups
    .map((group) => {
      const [first] = group as [Known];
      const one = group.length === 1;
      const gap = Math.abs(first.y - first.x);
      const field = fieldOf(first);
      const said = [
        `${x.name} ${range(
          group.map((d) => d.x),
          x.unit ?? '',
        )}`,
        `${y.name} ${range(
          group.map((d) => d.y),
          y.unit ?? '',
        )}`,
        size ? `${size.name} ${fullAmount(first.size!, size.unit)}` : '',
        sides && one && gap ? `${field} ${fullAmount(gap, y.unit)}` : field,
        first.unsure ? unsureWords(first) : '',
      ].filter(Boolean);
      const name = one ? first.name : `${group.length}${counted}`;
      return {
        key: first.name,
        name,
        named: one && (!!first.mark || known.length <= NAMED),
        mark: !!first.mark && one,
        faded: marking && !first.mark,
        unsure: !!first.unsure,
        category: first.category === undefined ? undefined : String(first.category),
        size: sizeOf(group.length, inTens && !alone(first)),
        d: area?.wide(first.size!),
        x: places(mean(group.map((d) => px(d.x)))),
        y: places(mean(group.map((d) => py(d.y)))),
        words: [name, ...said].join(', '),
        tip: [name, ...said].join('\n'),
      };
    })
    .sort((a, b) => a.x - b.x || a.y - b.y);
  const moved = apart(drawn);
  const stop = Math.max(
    0,
    drawn.findIndex((d) => d.mark),
  );
  /* the smaller over the larger, or it would not be seen */
  const order = [...drawn].sort((a, b) => parseFloat(b.d ?? '') - parseFloat(a.d ?? ''));
  const line = (axis: MapAxis, v: number, given?: number) =>
    `${given === undefined ? '가운데값 ' : ''}${fullAmount(v, axis.unit)}에서 나눔`;
  return {
    xTicks: ticks(xLines, px),
    yTicks: ticks(yLines, py),
    /* the names of the axes, with the amount at which each is parted */
    xName: { name: x.name, line: parted && known.length ? line(x, at.x, split?.x) : undefined },
    yName: { name: y.name, line: parted && known.length ? line(y, at.y, split?.y) : undefined },
    lines: parted && known.length ? { x: px(at.x), y: py(at.y) } : undefined,
    corners: sides
      ? { topLeft: sides.over, topRight: '같음', bottomLeft: '', bottomRight: sides.under }
      : quarters && {
          topLeft: quarterWords(quarters.topLeft),
          topRight: quarterWords(quarters.topRight),
          bottomLeft: quarterWords(quarters.bottomLeft),
          bottomRight: quarterWords(quarters.bottomRight),
        },
    /* the quarters that have a ground */
    grounds: QUARTERS.flatMap(([key, edge, side]) => {
      const q = parted && known.length ? quarters?.[key] : undefined;
      return typeof q === 'object' && q.category
        ? [{ edge, side, category: String(q.category), at: { '--_x': px(at.x), '--_y': py(at.y) } }]
        : [];
    }),
    equal: !!sides,
    dots: drawn.map((d, i) => ({
      ...d,
      ...moved[i]!,
      side: sideOf(d.x),
      stop: i === stop,
      place: {
        '--_x': d.x,
        '--_y': d.y,
        ...(d.d ? { '--_d': d.d, '--_z': order.indexOf(d) + 1 } : {}),
      } as Record<string, number | string>,
    })),
    sized: !!size,
    sizes: [
      ...sizeWords(
        drawn.filter((d) => d.mark || !d.unsure),
        counted,
      ),
      ...(area?.notes ?? []),
      ...(drawn.some((d) => d.unsure)
        ? [{ size: 'unsure', words: inTens ? `확실하지 않은 1${counted}` : UNSURE }]
        : []),
    ],
    missing: leftOut(
      dots.filter((d) => !whole(d)),
      counted,
    ),
  };
}

/** The same things as a table, in the order they were given. */
export function mapTable({
  dots,
  x,
  y,
  size,
}: Pick<MapGiven, 'dots' | 'x' | 'y' | 'size'>): ReturnType<typeof tableFigure> {
  const cell = (v: number | null | undefined, d: MapDot, unit?: string) =>
    v === null || v === undefined
      ? { words: unknownWords(d), long: !!d.reason }
      : { words: fullAmount(v, unit), long: false };
  return {
    heads: ['이름', x.name, y.name, ...(size ? [size.name] : [])],
    rows: dots.map((d) => ({
      name: d.unsure ? `${d.name} (${unsureWords(d)})` : d.name,
      cells: [
        cell(d.x, d, x.unit),
        cell(d.y, d, y.unit),
        ...(size ? [cell(d.size, d, size.unit)] : []),
      ],
    })),
  };
}
