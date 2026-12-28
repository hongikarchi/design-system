/* dependency.ts: where the things of a dependency map stand and how the lines between them run (the part
   `dependency-map`). A thing stands right of all it waits for; what hangs together stands together, and
   what no line reaches stands under it all. No DOM. */

/** `from` is done before `to`. */
export interface DependencyLink {
  from: string;
  to: string;
}
/** A place on the map: a column from the left, a row from the top. */
export interface MapPlace {
  col: number;
  row: number;
}
/** The size of a thing and the gaps between two, in 1/16 rem (the unit of the drawing). */
export const MAP = { w: 276, h: 64, x: 58, y: 9 };

const ids = (links: DependencyLink[], id: string, way: 'from' | 'to'): string[] =>
  links.filter((l) => l[way] === id).map((l) => l[way === 'from' ? 'to' : 'from']);
export const before = (links: DependencyLink[], id: string): string[] => ids(links, id, 'to');
export const after = (links: DependencyLink[], id: string): string[] => ids(links, id, 'from');

/** A thing and all that is reached from it one way, however far. */
const far = (links: DependencyLink[], id: string, step: typeof before): Set<string> => {
  const seen = new Set([id]);
  const next = [id];
  while (next.length)
    for (const n of step(links, next.pop()!))
      if (!seen.has(n)) {
        seen.add(n);
        next.push(n);
      }
  return seen;
};
/** A thing, all it waits for and all that waits for it, however far. */
export const chainOf = (links: DependencyLink[], id: string): Set<string> =>
  new Set([...far(links, id, before), ...far(links, id, after)]);
/** The things that wait on this one while it waits on them, itself left out: none where no circle passes it. */
export const circleOf = (links: DependencyLink[], id: string): string[] => {
  const next = far(links, id, after);
  return [...far(links, id, before)].filter((n) => n !== id && next.has(n));
};

/** The place of every thing. A link to a thing that is not there, or one that closes a circle, is left out. */
export const mapPlaces = (all: string[], given: DependencyLink[]): Map<string, MapPlace> => {
  const known = new Set(all);
  const links: DependencyLink[] = [];
  for (const l of given)
    if (known.has(l.from) && known.has(l.to) && !far(links, l.to, after).has(l.from)) links.push(l);
  /* the column: one past the furthest thing it waits for; what waits for nothing stands right before what waits for it */
  const col = new Map<string, number>();
  const depth = (id: string): number => {
    if (!col.has(id)) col.set(id, Math.max(-1, ...before(links, id).map(depth)) + 1);
    return col.get(id)!;
  };
  all.forEach(depth);
  for (const id of all)
    if (!before(links, id).length && after(links, id).length)
      col.set(id, Math.min(...after(links, id).map((n) => col.get(n)!)) - 1);
  /* the groups: what is joined by any line */
  const left = new Set(all);
  const places = new Map<string, MapPlace>();
  const taken = new Set<string>();
  const groups: string[][] = [];
  for (const id of all) {
    if (!left.has(id)) continue;
    const group: string[] = [];
    const next = [id];
    left.delete(id);
    while (next.length) {
      const n = next.shift()!;
      group.push(n);
      for (const m of [...before(links, n), ...after(links, n)]) if (left.delete(m)) next.push(m);
    }
    groups.push(group);
  }
  const columns = Math.max(0, ...all.map((id) => col.get(id)! + 1));
  /* the biggest first, each where it first fits */
  for (const group of groups.filter((g) => g.length > 1).sort((a, b) => b.length - a.length)) {
    const own = rowsOf(group, links, col);
    const first = Math.min(...group.map((id) => col.get(id)!));
    const wide = Math.max(...group.map((id) => col.get(id)!)) - first + 1;
    const high = Math.max(...own.values()) + 1;
    const fits = (c: number, r: number) => {
      for (let i = 0; i < wide; i++)
        for (let j = 0; j < high; j++) if (taken.has(`${c + i} ${r + j}`)) return false;
      return true;
    };
    let c = 0,
      r = 0;
    while (!fits(c, r)) if (++c > columns - wide) ((c = 0), r++);
    for (let i = 0; i < wide; i++) for (let j = 0; j < high; j++) taken.add(`${c + i} ${r + j}`);
    for (const id of group)
      places.set(id, { col: col.get(id)! - first + c, row: r + own.get(id)! });
  }
  /* what no line reaches waits for nothing and is waited for by nothing: under the rest, from the left, and out of the
     last column, where it would look like the last to be done */
  const under = Math.max(-1, ...[...places.values()].map((p) => p.row)) + 1;
  groups
    .filter((g) => g.length === 1)
    .forEach(([id], i) => {
      const across = Math.max(1, columns - 1);
      places.set(id!, { col: i % across, row: under + Math.floor(i / across) });
    });
  return places;
};

/** The rows of a group, from its own top: column by column, each thing as near as it can to the middle of what it waits
    for. */
const rowsOf = (group: string[], links: DependencyLink[], col: Map<string, number>) => {
  const rows = new Map<string, number>();
  /* the last things first: over each stand the things it waits for, one under another */
  const count = new Map<number, number>();
  const put = (id: string) => {
    if (rows.has(id)) return;
    const c = col.get(id)!;
    const prior = before(links, id).filter((n) => !rows.has(n));
    prior.forEach(put);
    const own = before(links, id).map((n) => rows.get(n)!);
    const want = own.length ? Math.floor((Math.min(...own) + Math.max(...own)) / 2) : 0;
    const row = Math.max(want, count.get(c) ?? 0);
    rows.set(id, row);
    count.set(c, row + 1);
  };
  group
    .filter((id) => !after(links, id).length)
    .sort((a, b) => col.get(b)! - col.get(a)!)
    .forEach(put);
  const top = Math.min(...rows.values());
  return new Map([...rows].map(([id, r]) => [id, r - top]));
};

/** Where a place's top left corner is, in the drawing's unit. */
export const corner = (p: MapPlace) => ({ x: p.col * (MAP.w + MAP.x), y: p.row * (MAP.h + MAP.y) });
/** The size of the whole drawing. */
export const mapSize = (places: Iterable<MapPlace>) => {
  let w = 0,
    h = 0;
  for (const p of places) {
    const c = corner(p);
    w = Math.max(w, c.x + MAP.w);
    h = Math.max(h, c.y + MAP.h);
  }
  return { w, h };
};
/** A line of the map. */
export interface MapLine extends DependencyLink {
  /** Its two ends wait on each other. */
  circle: boolean;
  line: string;
  arrow: string;
}
/** The room at both sides for the lines that run back. */
const SIDE = 24;

/** The whole drawing: the places, the lines, the size and the room left of the first column. A line runs to the right
    only; with `circles` those that run back are drawn too. */
export const mapOf = (
  all: string[],
  links: DependencyLink[],
  { own = new Map<string, MapPlace>(), circles = false } = {},
) => {
  const places = new Map([...mapPlaces(all, links), ...own]);
  const known = links.filter((l) => l.from !== l.to && places.has(l.from) && places.has(l.to));
  const back = (l: DependencyLink) => places.get(l.from)!.col >= places.get(l.to)!.col;
  const drawn = circles ? known : known.filter((l) => !back(l));
  const side = drawn.some(back) ? SIDE : 0;
  const { w, h } = mapSize(places.values());
  const rings = new Map(all.map((id) => [id, circleOf(drawn, id)]));
  const lines = drawn.map((l): MapLine => ({
    ...l,
    circle: rings.get(l.from)!.includes(l.to),
    ...(back(l) ? backPath : linePath)(places.get(l.from)!, places.get(l.to)!),
  }));
  return { places, lines, rings, side, w: w + 2 * side, h };
};

/** Where an arrow key goes from a thing: up and down in its column, left and right to the nearest row of the next
    column. None there, or another key: undefined. */
export const mapStep = (
  places: Map<string, MapPlace>,
  id: string,
  key: string,
): string | undefined => {
  const here = places.get(id);
  if (!here) return;
  const way = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
  const across = key === 'ArrowRight' || key === 'ArrowLeft';
  if (!across && key !== 'ArrowDown' && key !== 'ArrowUp') return;
  const far = ({ col, row }: MapPlace) =>
    across
      ? [(col - here.col) * way, Math.abs(row - here.row)]
      : [(row - here.row) * way, Math.abs(col - here.col)];
  let best: string | undefined,
    [near, off] = [Infinity, Infinity];
  for (const [n, place] of places) {
    const [a, b] = far(place) as [number, number];
    if (a <= 0 || (!across && b)) continue;
    if (a < near || (a === near && b < off)) [best, near, off] = [n, a, b];
  }
  return best;
};

const arrowAt = (x: number, y: number) => `M${x - 8} ${y - 4}L${x - 1} ${y}L${x - 8} ${y + 4}Z`;
/** A line that runs back: out at the right, through the gap between two rows, and in at the left as every other. */
const backPath = (a: MapPlace, b: MapPlace): { line: string; arrow: string } => {
  const p = corner(a),
    q = corner(b);
  const m = 26,
    x = p.x + MAP.w,
    y1 = p.y + MAP.h / 2,
    y2 = q.y + MAP.h / 2,
    y = y1 + (y2 >= y1 ? 1 : -1) * (MAP.h + MAP.y) * 0.5;
  return {
    line: `M${x} ${y1}C${x + m} ${y1} ${x + m} ${y} ${x} ${y}H${q.x}C${q.x - m} ${y} ${q.x - m} ${y2} ${q.x - 7} ${y2}`,
    arrow: arrowAt(q.x, y2),
  };
};
/** The line between two things and the point of its arrow. One that passes a column runs in the gap between its rows. */
export const linePath = (a: MapPlace, b: MapPlace): { line: string; arrow: string } => {
  const p = corner(a),
    q = corner(b);
  const x1 = p.x + MAP.w,
    y1 = p.y + MAP.h / 2,
    x2 = q.x,
    y2 = q.y + MAP.h / 2;
  const arrow = arrowAt(x2, y2);
  if (b.col - a.col === 1) {
    const m = (x2 - x1) / 2;
    return { line: `M${x1} ${y1}C${x1 + m} ${y1} ${x2 - m - 6} ${y2} ${x2 - 7} ${y2}`, arrow };
  }
  const m = 26,
    y = y1 + (y2 >= y1 ? 1 : -1) * (MAP.h + MAP.y) * 0.5,
    in1 = corner({ col: a.col + 1, row: 0 }).x,
    out = corner({ col: b.col - 1, row: 0 }).x + MAP.w;
  return {
    line: `M${x1} ${y1}C${x1 + m} ${y1} ${in1 - m} ${y} ${in1} ${y}H${out}C${out + m} ${y} ${x2 - m} ${y2} ${x2 - 7} ${y2}`,
    arrow,
  };
};
