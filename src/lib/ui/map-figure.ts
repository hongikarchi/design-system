/* map-figure.ts: where the dots of a `dot-map` stand, which of them are named, and what they say. The registry and the React
   component draw from the same answers. Places are in percent of the plot, from the top left. No DOM. */
import {
  apart,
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
  fullAmount,
  shortAmount,
  unknownWords,
  type tableFigure,
  type Unknown,
} from './figures';

/** One thing: its name and its two amounts; `null` where one is not known, with what is `known` of it and the `reason`. */
export interface MapDot extends Unknown {
  name: string;
  x: number | null;
  y: number | null;
  /** Named whatever the number of dots, and drawn stronger than the others. */
  mark?: boolean;
}
/** What is measured along an axis. */
export interface MapAxis {
  name: string;
  /** After the amount in full (원, 회). */
  unit?: string;
}
/** What lying in each quarter means, in a few words (많이 팔리고 많이 남음). */
export interface MapQuarters {
  topLeft: string;
  topRight: string;
  bottomLeft: string;
  bottomRight: string;
}
export interface MapGiven {
  dots: MapDot[];
  x: MapAxis;
  y: MapAxis;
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
type Known = MapDot & { x: number; y: number };

export function mapFigure({ dots, x, y, quarters, split, equal, counted = '개' }: MapGiven) {
  const known = dots.filter((d): d is Known => d.x !== null && d.y !== null);
  const sides =
    equal === true ? { over: '생각보다 많음', under: '생각보다 적음' } : equal || undefined;
  const parted = !sides && !!(quarters || split);
  const at = {
    x: split?.x ?? median(known.map((d) => d.x)),
    y: split?.y ?? median(known.map((d) => d.y)),
  };
  const [xs, ys] = [known.map((d) => d.x), known.map((d) => d.y)];
  const own = (all: number[], line: number) => axisLines(parted ? [...all, line] : all, 5);
  const [xLines, yLines] = sides
    ? [axisLines([...xs, ...ys], 5), axisLines([...xs, ...ys], 5)]
    : [own(xs, at.x), own(ys, at.y)];
  const on = (lines: number[], v: number) => ((v - lines[0]!) / (lines.at(-1)! - lines[0]!)) * 100;
  const [px, py] = [
    (v: number) => places(on(xLines, v)),
    (v: number) => places(100 - on(yLines, v)),
  ];
  const ticks = (lines: number[], place: (v: number) => number) =>
    lines.map((v) => ({ at: place(v), words: shortAmount(v, lines[1]! - lines[0]!) }));

  /* an amount on a line is over it, or right of it */
  const fieldOf = (d: Known) => {
    if (sides) return d.y > d.x ? sides.over : d.y < d.x ? sides.under : '같음';
    if (!parted) return '';
    const side = d.x >= at.x ? 'Right' : 'Left';
    return quarters?.[`${d.y >= at.y ? 'top' : 'bottom'}${side}`] ?? '';
  };
  const marking = known.some((d) => d.mark);
  /* tens never reach over a line: a dot says on which side all of its things are */
  const fields = [...new Set(known.map(fieldOf))];
  const groups =
    known.length > MANY
      ? [
          ...known.filter((d) => d.mark).map((d) => [d]),
          ...fields.flatMap((f) =>
            tens(
              known.filter((d) => !d.mark && fieldOf(d) === f),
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
        sides && one && gap ? `${field} ${fullAmount(gap, y.unit)}` : field,
      ].filter(Boolean);
      const name = one ? first.name : `${group.length}${counted}`;
      return {
        key: first.name,
        name,
        named: one && (!!first.mark || known.length <= NAMED),
        mark: !!first.mark && one,
        faded: marking && !first.mark,
        size: sizeOf(group.length, known.length > MANY && !first.mark),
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
      : parted
        ? quarters
        : undefined,
    equal: !!sides,
    dots: drawn.map((d, i) => ({ ...d, ...moved[i]!, side: sideOf(d.x), stop: i === stop })),
    sizes: sizeWords(drawn, counted),
    missing: leftOut(
      dots.filter((d) => d.x === null || d.y === null),
      counted,
    ),
  };
}

/** The same things as a table, in the order they were given. */
export function mapTable({
  dots,
  x,
  y,
}: Pick<MapGiven, 'dots' | 'x' | 'y'>): ReturnType<typeof tableFigure> {
  const cell = (v: number | null, d: MapDot, unit?: string) =>
    v === null
      ? { words: unknownWords(d), long: !!d.reason }
      : { words: fullAmount(v, unit), long: false };
  return {
    heads: ['이름', x.name, y.name],
    rows: dots.map((d) => ({
      name: d.name,
      cells: [cell(d.x, d, x.unit), cell(d.y, d, y.unit)],
    })),
  };
}
