/* name-place.ts: where the names in the charts of dots stand clear of the dots, of one another and of the edge. What is free
   depends on how large the chart is drawn, so it is measured; before that, or with no script, they stand beside their
   dots. */
import { freeTarget, type Box } from './amount-place';

interface Spot {
  /** The left and the top of the words, from the middle of their dot, in px. */
  x: number;
  y: number;
  /** So far off that a fine line leads to them. */
  far: boolean;
}
interface Size {
  width: number;
  height: number;
}

const AIR = 3;
const meet = (a: Box, b: Box, air = 0) =>
  a.left < b.right + air &&
  b.left < a.right + air &&
  a.top < b.bottom + air &&
  b.top < a.bottom + air;

/** The places round a dot, the best first: beside it, over and under it, at its corners, and the same further off. */
function spotsOf({ width, height }: Size, radius: number): Spot[] {
  const round = (off: number, far: boolean): Spot[] => {
    const [right, left, over, under] = [off, -off - width, -off - height, off];
    const [midX, midY] = [-width / 2, -height / 2];
    const near = off * 0.6;
    return [
      { x: right, y: midY, far },
      { x: left, y: midY, far },
      { x: midX, y: over, far },
      { x: midX, y: under, far },
      { x: near, y: -near - height, far },
      { x: near, y: near, far },
      { x: -near - width, y: -near - height, far },
      { x: -near - width, y: near, far },
    ];
  };
  return [
    ...round(radius + 4, false),
    ...[18, 30, 42].flatMap((more) => round(radius + more, true)),
  ];
}

/** The place of each name, all in px of the plot; nothing for a name that finds none. All names find one where that can be;
    else the first ones come first. `lines` are crossed only where no other place is free. Without `leads` a name stands
    beside its dot or nowhere. */
export function freeNames(
  names: { dot: Box; size: Size }[],
  dots: Box[],
  within: Box,
  lines: (box: Box) => boolean = () => false,
  leads = true,
): (Spot | undefined)[] {
  const choices = names.map(({ dot, size }) => {
    const [x, y] = [(dot.left + dot.right) / 2, (dot.top + dot.bottom) / 2];
    const free = spotsOf(size, (dot.right - dot.left) / 2).flatMap((spot) => {
      const left = x + spot.x;
      const top = y + spot.y;
      const box: Box = { left, top, right: left + size.width, bottom: top + size.height };
      const inside =
        box.left >= within.left &&
        box.top >= within.top &&
        box.right <= within.right &&
        box.bottom <= within.bottom;
      return inside && (leads || !spot.far) && !dots.some((d) => meet(box, d, AIR - 1))
        ? [{ spot, box }]
        : [];
    });
    const near = free.filter((f) => !f.spot.far);
    const far = free.filter((f) => f.spot.far);
    return [near, far].flatMap((some) => [
      ...some.filter((f) => !lines(f.box)),
      ...some.filter((f) => lines(f.box)),
    ]);
  });
  let left = 4000; // tries: the names of eight dots are found long before
  const all = (i: number, taken: Box[]): Spot[] | undefined => {
    if (i === names.length) return [];
    for (const { spot, box } of choices[i]!) {
      if (left-- <= 0) return undefined;
      if (taken.some((t) => meet(box, t, AIR))) continue;
      const rest = all(i + 1, [...taken, box]);
      if (rest) return [spot, ...rest];
    }
    return undefined;
  };
  const found = all(0, []);
  if (found) return found;
  const taken: Box[] = [];
  return choices.map((some) => {
    const free = some.find(({ box }) => !taken.some((t) => meet(box, t, AIR)));
    if (free) taken.push(free.box);
    return free?.spot;
  });
}

/** The tops of boxes of these heights, each with its middle as near to its own place as keeps them in order, apart and
    inside `room`. In px. */
export function stacked(middles: number[], heights: number[], room: number): number[] {
  /* without the heights before it each box only has to stand no higher than the one before */
  const before = heights.map((_, i) => heights.slice(0, i).reduce((sum, h) => sum + h, 0));
  const runs: { sum: number; n: number }[] = [];
  middles.forEach((middle, i) => {
    runs.push({ sum: middle - heights[i]! / 2 - before[i]!, n: 1 });
    while (runs.length > 1) {
      const [a, b] = runs.slice(-2) as [(typeof runs)[0], (typeof runs)[0]];
      if (a.sum / a.n <= b.sum / b.n) break;
      runs.splice(-2, 2, { sum: a.sum + b.sum, n: a.n + b.n });
    }
  });
  const spare = Math.max(0, room - heights.reduce((sum, h) => sum + h, 0));
  return runs
    .flatMap((r) => Array<number>(r.n).fill(r.sum / r.n))
    .map((top, i) => Math.min(spare, Math.max(0, top)) + before[i]!);
}

const watched = (of: Element[], place: () => void) => {
  const watch = new ResizeObserver(place);
  for (const el of of) watch.observe(el);
  return () => watch.disconnect();
};

/** Puts the average of each stretch of `limit-dots` at its line, over or under it, clear of the dots and of the other
    words; `data-beside` says that all of them found room. In px of the plot. */
function placeMeans(chart: HTMLElement, means: HTMLElement[], plot: HTMLElement, others: Box[]) {
  const on = (mean: HTMLElement, name: string) => Number(mean.style.getPropertyValue(name)) / 100;
  const free = means.map((mean) => {
    const [from, to] = ['--_from', '--_to'].map((name) => on(mean, name) * plot.offsetWidth);
    const y = on(mean, '--_y') * plot.offsetHeight;
    const size = { width: mean.offsetWidth, height: mean.offsetHeight };
    const off = size.height / 2 + 4;
    const at = freeTarget(
      [],
      size,
      { x: 4, y: y - off },
      y + off,
      { left: 0, top: -8, right: to! - from!, bottom: plot.offsetHeight + 8 },
      others.map((o) => ({ ...o, left: o.left - from!, right: o.right - from! })),
    );
    mean.style.setProperty('--_left', `${from! + at.x}px`);
    mean.style.setProperty('--_top', `${at.y - size.height / 2}px`);
    return !at.crossed;
  });
  chart.toggleAttribute('data-beside', free.length > 0 && free.every(Boolean));
}

/** Puts the names of a `dot-map` in their places, now and whenever the chart changes its size. Gives back what ends it. */
export function placeNames(chart: HTMLElement): (() => void) | undefined {
  const plot = chart.querySelector<HTMLElement>('.ui-dot-map__plot');
  const names = [...chart.querySelectorAll<HTMLElement>('.ui-dot-map__name')];
  const means = [...chart.querySelectorAll<HTMLElement>('.ui-limit-dots__mean')];
  if (!plot || !(names.length || means.length) || typeof ResizeObserver === 'undefined') return;
  const place = () => {
    const origin = plot.getBoundingClientRect();
    const scale = origin.width / plot.offsetWidth;
    if (!scale) return; // not drawn
    const dots = [...plot.querySelectorAll<HTMLElement>('.ui-dot-map__dot')];
    const boxes = dots.map((dot): Box => {
      const { left, top, right, bottom } = dot.getBoundingClientRect();
      return {
        left: (left - origin.left) / scale,
        top: (top - origin.top) / scale,
        right: (right - origin.left) / scale,
        bottom: (bottom - origin.top) / scale,
      };
    });
    const { marginLeft, marginTop } = getComputedStyle(plot);
    const [airX, airY] = [parseFloat(marginLeft) - 4, parseFloat(marginTop)];
    const [wide, high] = [plot.offsetWidth, plot.offsetHeight];
    const line = plot.querySelector<HTMLElement>('.ui-dot-map__split');
    const [x, y] = ['--_x', '--_y'].map((v) => Number(line?.style.getPropertyValue(v) || -99));
    /* where one stretch of `limit-dots` turns into the next, too */
    const uprights = [
      x!,
      ...[...plot.querySelectorAll<HTMLElement>('.ui-limit-dots__turn')].map((turn) =>
        Number(turn.style.getPropertyValue('--_x')),
      ),
    ].map((at) => (at / 100) * wide);
    const crossed = (b: Box) => {
      if (plot.querySelector('.ui-dot-map__equal')) {
        const over = (bx: number, by: number) => by / high + bx / wide - 1;
        return over(b.left, b.top) < 0 && over(b.right, b.bottom) > 0;
      }
      const atY = (y! / 100) * high;
      return uprights.some((at) => b.left < at && at < b.right) || (b.top < atY && atY < b.bottom);
    };
    const own = names.map((name) => boxes[Number(name.dataset.at)]!);
    const spots = freeNames(
      names.map((name, i) => ({
        dot: own[i]!,
        size: { width: name.offsetWidth, height: name.offsetHeight },
      })),
      boxes,
      { left: -airX, top: -airY, right: wide + airX, bottom: high + airY },
      crossed,
      !chart.matches('.ui-limit-dots'), // days in a row would be a knot of lines
    );
    names.forEach((name, i) => {
      const spot = spots[i];
      name.style.visibility = spot ? '' : 'hidden'; // its dot says it
      if (!spot) return;
      const [width, height] = [name.offsetWidth, name.offsetHeight];
      const dot = own[i]!;
      const middle = { x: (dot.left + dot.right) / 2, y: (dot.top + dot.bottom) / 2 };
      const [left, top] = [middle.x + spot.x, middle.y + spot.y];
      name.style.setProperty('--_left', `${left}px`);
      name.style.setProperty('--_top', `${top}px`);
      const box = { left, top, right: left + width, bottom: top + height };
      name.toggleAttribute('data-crossed', crossed(box));
      /* the line from the nearest point of the words to the dot, from the words' own corner */
      const from = {
        x: Math.min(width, Math.max(0, -spot.x)),
        y: Math.min(height, Math.max(0, -spot.y)),
      };
      const to = { x: -spot.x - from.x, y: -spot.y - from.y };
      const lead = name.querySelector<HTMLElement>('i')!;
      lead.style.cssText = spot.far
        ? `display:block;left:${from.x}px;top:${from.y}px;width:${Math.hypot(to.x, to.y)}px;rotate:${Math.atan2(to.y, to.x)}rad`
        : '';
    });
    const named = names.flatMap((name, i): Box[] => {
      const [spot, dot] = [spots[i], own[i]!];
      if (!spot) return [];
      const left = (dot.left + dot.right) / 2 + spot.x;
      const top = (dot.top + dot.bottom) / 2 + spot.y;
      return [{ left, top, right: left + name.offsetWidth, bottom: top + name.offsetHeight }];
    });
    const atY = (y! / 100) * high;
    placeMeans(chart, means, plot, [
      ...boxes,
      ...named,
      { left: 0, top: atY, right: wide, bottom: atY },
    ]);
  };
  place();
  return watched([plot, ...names, ...means], place);
}

/** Moves the words at the two ends of a `slope-chart` apart, as high as they are, now and whenever the chart changes its
    size; the chart grows where they need more. Gives back what ends it. */
export function placeEnds(chart: HTMLElement): (() => void) | undefined {
  const plot = chart.querySelector<HTMLElement>('.ui-slope-chart__plot');
  const columns = [...chart.querySelectorAll<HTMLElement>('.ui-slope-chart__ends')];
  if (!plot || typeof ResizeObserver === 'undefined') return;
  const wordsOf = (column: HTMLElement) => [...column.children] as HTMLElement[];
  const place = () => {
    if (!plot.offsetWidth) return; // not drawn
    const heights = columns.map((c) => wordsOf(c).map((w) => w.offsetHeight + 4));
    const need = Math.max(...heights.map((some) => some.reduce((sum, h) => sum + h, 0)));
    chart.style.setProperty('--_need', `${need}px`);
    const room = plot.offsetHeight;
    columns.forEach((column, c) => {
      const words = wordsOf(column);
      const middles = words.map((w) => (Number(w.style.getPropertyValue('--_y')) / 100) * room);
      stacked(middles, heights[c]!, room).forEach((top, i) => {
        const at = `${top + heights[c]![i]! / 2}px`;
        words[i]!.style.setProperty('--_place', at);
        const leads = chart.querySelectorAll<HTMLElement>('.ui-slope-chart__leads')[c]!;
        (leads.children[i] as HTMLElement).style.setProperty('--_place', at);
      });
    });
  };
  place();
  return watched([plot, ...columns.flatMap(wordsOf)], place);
}
