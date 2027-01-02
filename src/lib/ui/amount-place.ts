/* amount-place.ts: where the words in a `line-chart` stand clear of its lines, its dots and one another. What is free
   depends on how large the chart is drawn, so it is measured; before that, or with no script, they stand where the look
   puts them.
   The words of the target: over or under its line, at an end or between. They are never left out: with no free place
   they stand on the panel's own ground, over what runs there.
   The amount of the current month, once the line goes on to a forecast: over, under or left of its dot. With no free
   place it is left out: its dot says it. */

type Point = { x: number; y: number };
export type Box = { left: number; top: number; right: number; bottom: number };

const GAP = 3; // half of the line, and a little air
const DOT = 6; // the same around a dot

const grown = (b: Box, by: number): Box => ({
  left: b.left - by,
  top: b.top - by,
  right: b.right + by,
  bottom: b.bottom + by,
});
const meet = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Whether the line from `p` to `q` runs through the box: what is left of it between the box's sides. */
const runsThrough = (p: Point, q: Point, box: Box) => {
  let [from, to] = [0, 1];
  for (const [start, run, low, high] of [
    [p.x, q.x - p.x, box.left, box.right],
    [p.y, q.y - p.y, box.top, box.bottom],
  ] as const) {
    if (!run && (start <= low || start >= high)) return false;
    if (!run) continue;
    const ends = [(low - start) / run, (high - start) / run];
    from = Math.max(from, Math.min(...ends));
    to = Math.min(to, Math.max(...ends));
  }
  return from < to;
};

/** Whether the box meets a dot of the line, but for the one that is `own`. */
const onDot = (box: Box, line: Point[], own?: number) =>
  line.some(
    (p, i) => i !== own && meet({ left: p.x, top: p.y, right: p.x, bottom: p.y }, grown(box, DOT)),
  );
const onLine = (box: Box, line: Point[]) =>
  line.some((p, i) => i > 0 && runsThrough(line[i - 1]!, p, grown(box, GAP)));
const onOther = (box: Box, within: Box, others: Box[]) =>
  box.left < within.left ||
  box.top < within.top ||
  box.right > within.right ||
  box.bottom > within.bottom ||
  others.some((o) => meet(o, grown(box, GAP)));

/** The middle of the words, from the dot, in px; nothing where no place is free. `line` is all the dots in order, `now`
    the current one, `within` what the words stay in, `others` what else they keep clear of. */
export function freePlace(
  line: Point[],
  now: number,
  words: { width: number; height: number },
  within: Box,
  others: Box[],
): Point | undefined {
  const dot = line[now]!;
  const next = line[now + 1];
  const [half, off] = [words.width / 2, words.height / 2 + 11];
  const side = next && next.y < dot.y ? 1 : -1; // where the line that goes on does not run
  const places = [side, -side].flatMap((s) =>
    [1, 0.5, 0, -0.5, -1].map((at) => ({ x: at * half, y: s * off })),
  );
  return [...places, { x: -half - 10, y: 0 }].find(({ x, y }) => {
    const box: Box = {
      left: dot.x + x - half,
      top: dot.y + y - words.height / 2,
      right: dot.x + x + half,
      bottom: dot.y + y + words.height / 2,
    };
    return !onOther(box, within, others) && !onDot(box, line, now) && !onLine(box, line);
  });
}

/** Where the words of the target stand: their left edge and the middle of their height, in px, and whether they lie over
    a line there. `own` is where the look puts them, `over` the other side of the target's line; along the line they keep
    to the ends as long as one is free. */
export function freeTarget(
  line: Point[],
  words: { width: number; height: number },
  own: Point,
  over: number,
  within: Box,
  others: Box[],
): Point & { crossed: boolean } {
  const far = within.right - words.width;
  const steps = Array.from({ length: 19 }, (_, i) => (far * (i + 1)) / 20);
  const places = [[own.x, far - own.x], steps].flatMap((xs) =>
    [own.y, over].flatMap((y) => xs.map((x) => ({ x, y }))),
  );
  const boxOf = ({ x, y }: Point): Box => ({
    left: x,
    top: y - words.height / 2,
    right: x + words.width,
    bottom: y + words.height / 2,
  });
  /* over a line at worst; a dot is left to be seen where that can be */
  const open = places.filter((at) => {
    const box = boxOf(at);
    return !onOther(box, within, others) && !onDot(box, line);
  });
  const free = open.find((at) => !onLine(boxOf(at), line));
  return { ...(free ?? open[0] ?? own), crossed: !free };
}

/** Puts the words in their places, now and whenever the chart or the words change their size. Gives back what ends it. */
export function placeWords(chart: HTMLElement): (() => void) | undefined {
  const plot = chart.querySelector<HTMLElement>('.ui-line-chart__plot');
  const amount = plot?.querySelector<HTMLElement>(':scope > .ui-line-chart__end[data-side]');
  const target = plot?.querySelector<HTMLElement>('.ui-line-chart__target');
  const said = target?.querySelector('span');
  if (!plot || (!amount && !said) || typeof ResizeObserver === 'undefined') return;
  const place = () => {
    const origin = plot.getBoundingClientRect();
    const scale = origin.width / plot.offsetWidth;
    if (!scale) return; // not drawn
    const boxOf = (what: Element | Range): Box => {
      const { left, top, right, bottom } = what.getBoundingClientRect();
      return {
        left: (left - origin.left) / scale,
        top: (top - origin.top) / scale,
        right: (right - origin.left) / scale,
        bottom: (bottom - origin.top) / scale,
      };
    };
    const dots = [...plot.querySelectorAll('.ui-line-chart__dot:not([data-dotless])')];
    const line = dots.map((dot) => {
      const { left, top, right, bottom } = boxOf(dot);
      return { x: (left + right) / 2, y: (top + bottom) / 2 };
    });
    const others = [...chart.querySelectorAll('.ui-line-chart__end[data-forecast]')].map(boxOf);
    for (const mark of plot.querySelectorAll('.ui-line-chart__marks > span > i'))
      others.push(boxOf(mark)); // the line of a numbered mark
    others.push(...[...chart.querySelectorAll('.ui-line-chart__ends > span')].map(boxOf));
    /* the edges of a range and the lines of several, point by point: their path is in percent of the plot */
    for (const edge of plot.querySelectorAll<SVGPathElement>(
      '.ui-line-chart__bound, .ui-line-chart__line > [data-category]',
    ))
      for (let i = 1; i <= 40; i++) {
        const at = edge.getPointAtLength((edge.getTotalLength() * i) / 40);
        const [x, y] = [(at.x / 100) * plot.offsetWidth, (at.y / 100) * plot.offsetHeight];
        others.push({ left: x, top: y, right: x, bottom: y });
      }
    const within: Box = { left: 0, top: -8, right: plot.offsetWidth, bottom: plot.offsetHeight };
    const sizeOf = (words: HTMLElement) => ({
      width: words.offsetWidth,
      height: parseFloat(getComputedStyle(words).fontSize),
    });
    if (target && said) {
      const high = target.offsetHeight; // the words and the line under or over them
      const own = {
        x: said.offsetLeft,
        y: target.offsetTop + said.offsetTop + said.offsetHeight / 2,
      };
      const over = target.dataset.side === 'above' ? high : -high;
      const at = freeTarget(line, sizeOf(said), own, own.y + over, within, others);
      said.style.setProperty('--_dx', `${at.x - own.x}px`);
      said.style.setProperty('--_dy', `${at.y - own.y}px`);
      said.toggleAttribute('data-crossed', at.crossed);
      const y = target.offsetTop + (over > 0 ? high : 0);
      others.push(boxOf(said), { ...within, top: y, bottom: y });
    }
    if (!amount) return;
    const free = freePlace(
      line,
      dots.findIndex((dot) => dot.matches('[data-now]')),
      sizeOf(amount),
      { ...within, right: boxOf(chart).right },
      others,
    );
    amount.style.setProperty('--_dx', `${free ? free.x - amount.offsetWidth / 2 : 0}px`);
    amount.style.setProperty('--_dy', `${free?.y ?? 0}px`);
    amount.style.setProperty('--_shown', free ? 'visible' : 'hidden');
  };
  const watch = new ResizeObserver(place);
  watch.observe(plot);
  for (const words of [amount, said]) if (words) watch.observe(words);
  return () => watch.disconnect();
}
