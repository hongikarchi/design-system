/* dot-figure.ts: what the charts of dots share (`dot-map`, `before-after`, `limit-dots`, `slope-chart`): which amount is the middle one,
   which dots lie on one another, when one dot stands for ten, and what is said of a thing that cannot be drawn. The
   registry and the React components draw from the same answers. No DOM. */
import { fullAmount, shortAmount, unknownNote, type Unknown } from './figures';

/** Above so many a dot stands for ten. */
export const MANY = 60;
export const TEN = 10;
/** Nearer than this, in percent of the plot, two dots are seen as one. */
const NEAR = 1.5;

export const places = (n: number) => Number(n.toFixed(2)) || 0;

export function median(values: number[]): number {
  const all = [...values].sort((a, b) => a - b);
  const half = all.length / 2;
  return all.length % 2 ? all[Math.floor(half)]! : ((all[half - 1] ?? 0) + (all[half] ?? 0)) / 2;
}

/** The average as it is written: whole from a hundred on, else with one decimal at most. */
export function average(values: number[]): number {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return Number(mean.toFixed(Math.abs(mean) < 100 ? 1 : 0)) || 0;
}

/** Things near one another in tens, and one group with those left over. `at` is where a thing lies, in any unit. */
export function tens<T>(things: T[], at: (thing: T) => [number, number]): T[][] {
  if (things.length <= TEN) return things.length ? [things] : [];
  const spans = [0, 1].map((k) => {
    const all = things.map((t) => at(t)[k]!);
    return Math.max(...all) - Math.min(...all);
  });
  return split(things, at, spans);
}
function split<T>(things: T[], at: (thing: T) => [number, number], spans: number[]): T[][] {
  if (things.length <= TEN) return [things];
  const wide = (k: number) => {
    const all = things.map((t) => at(t)[k]!);
    return (Math.max(...all) - Math.min(...all)) / (spans[k] || 1);
  };
  const k = wide(0) >= wide(1) ? 0 : 1;
  const sorted = [...things].sort((a, b) => at(a)[k]! - at(b)[k]!);
  const cut = Math.max(1, Math.round(things.length / TEN / 2)) * TEN;
  return [...split(sorted.slice(0, cut), at, spans), ...split(sorted.slice(cut), at, spans)];
}

/** How far each dot moves, in widths of a dot, so that several at one place are seen as several: side by side, three in a
    row. Dots that lie alone stay where they are. */
export function apart(dots: { x: number; y: number }[]): { dx: number; dy: number }[] {
  const heaps: number[][] = [];
  dots.forEach((dot, i) => {
    const heap = heaps.find(([first]) => {
      const f = dots[first!]!;
      return Math.abs(f.x - dot.x) < NEAR && Math.abs(f.y - dot.y) < NEAR;
    });
    if (heap) heap.push(i);
    else heaps.push([i]);
  });
  const moved = dots.map(() => ({ dx: 0, dy: 0 }));
  for (const heap of heaps) {
    const rows = Math.ceil(heap.length / 3);
    heap.forEach((i, k) => {
      const row = Math.floor(k / 3);
      const inRow = Math.min(3, heap.length - row * 3);
      moved[i] = { dx: (k % 3) - (inRow - 1) / 2, dy: row - (rows - 1) / 2 };
    });
  }
  return moved;
}

/** From the least to the greatest: 3~5회. */
export const range = (values: number[], unit: string) => {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return low === high ? fullAmount(low, unit) : `${fullAmount(low)}~${fullAmount(high, unit)}`;
};

/** How large a dot is: for ten, for fewer that were left over, or for the one thing it is. */
export const sizeOf = (n: number, inTens: boolean) =>
  inTens ? (n === TEN ? 'ten' : 'few') : 'one';

/** A line under the chart: a kind of dot and what it means. `name` has words alone; an `area` is as wide as `d` says. */
export interface DotNote {
  size: string;
  words: string;
  d?: string;
}
/** What the sizes of the dots mean, where not each is one thing. */
export const sizeWords = (dots: { size: string }[], counted: string): DotNote[] => {
  const has = (size: string) => dots.some((d) => d.size === size);
  if (!has('ten') && !has('few')) return [];
  return [
    { size: 'ten', words: `점 하나가 ${TEN}${counted}` },
    ...(has('few') ? [{ size: 'few', words: `${TEN}${counted}보다 적음` }] : []),
    ...(has('one') ? [{ size: 'one', words: `이름 붙은 점은 1${counted}` }] : []),
  ];
};

/** What is not known and so not drawn, in words; nothing where all is known. */
export function leftOut(
  things: ({ name: string } & Unknown)[],
  counted: string,
): string | undefined {
  if (!things.length) return undefined;
  const named = things.slice(0, 5).map((t) => {
    const note = unknownNote(t);
    return note ? `${t.name} (${note})` : t.name;
  });
  const rest = things.length - named.length;
  if (rest) named.push(`그 밖 ${rest}${counted}`);
  const exact = things.some((t) => t.known) ? '정확한 ' : '';
  return `${exact}값을 몰라 그리지 않은 ${things.length}${counted}: ${named.join(', ')}`;
}

/** Where a box of words opens: beside its dot, and over it in the middle, where a phone has no room beside it. */
export const sideOf = (x: number) =>
  x < 34 ? ('right' as const) : x > 66 ? ('left' as const) : ('top' as const);

/** The widest dot with an amount of its own, and the least that is still seen, in rem. */
const [WIDE, LEAST] = [2.25, 0.25];
/** Dots whose areas are true to their amounts: how wide one is, and two round amounts that show the scale. */
export function areas(values: number[], name: string, unit = '') {
  const most = Math.max(...values, 0);
  const wide = (v: number) =>
    `${places(Math.max(LEAST, most ? WIDE * Math.sqrt(Math.max(v, 0) / most) : 0))}rem`;
  const power = 10 ** Math.floor(Math.log10(most || 1));
  const round = [5, 2, 1].map((n) => places(n * power)).find((n) => n <= most) ?? most;
  const fifth = places(round / 5);
  const whole = values.every((v) => v % 1 === 0);
  const shown = most ? [round, ...(fifth && !(whole && fifth % 1) ? [fifth] : [])] : [];
  const notes: DotNote[] = [
    { size: 'name', words: `점의 넓이: ${name}` },
    ...shown.map((v) => ({ size: 'area', d: wide(v), words: shortAmount(v) + unit })),
  ];
  return { wide, notes };
}
