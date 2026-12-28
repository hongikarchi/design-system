/* amount-place.ts: where the amount of the current month stands in a `line-chart` whose line goes on to a forecast: over,
   under or left of its dot, where neither line runs, nor a dot, the target or the words at the end of the forecast. What
   is free depends on how large the chart is drawn, so it is measured; before that, or with no script, the amount stands
   where the look puts it. With no free place it is left out: its dot says it. */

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
    return (
      box.left >= within.left &&
      box.top >= within.top &&
      box.right <= within.right &&
      box.bottom <= within.bottom &&
      !others.some((o) => meet(o, grown(box, GAP))) &&
      !line.some((p, i) => {
        if (i === now) return false;
        return meet({ left: p.x, top: p.y, right: p.x, bottom: p.y }, grown(box, DOT));
      }) &&
      !line.some((p, i) => i > 0 && runsThrough(line[i - 1]!, p, grown(box, GAP)))
    );
  });
}

/** Puts the amount in its place, now and whenever the chart or the words change their size. Gives back what ends it. */
export function placeAmount(chart: HTMLElement): (() => void) | undefined {
  const plot = chart.querySelector<HTMLElement>('.ui-line-chart__plot');
  const amount = plot?.querySelector<HTMLElement>(':scope > .ui-line-chart__end[data-side]');
  if (!plot || !amount || typeof ResizeObserver === 'undefined') return;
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
    const dots = [...plot.querySelectorAll('.ui-line-chart__dot')];
    const line = dots.map((dot) => {
      const { left, top, right, bottom } = boxOf(dot);
      return { x: (left + right) / 2, y: (top + bottom) / 2 };
    });
    const others = [...chart.querySelectorAll('.ui-line-chart__end[data-forecast]')].map(boxOf);
    const target = plot.querySelector('.ui-line-chart__target');
    if (target) {
      const words = document.createRange();
      words.selectNodeContents(target);
      const [across, said] = [boxOf(target), boxOf(words)];
      const y = target.matches('[data-side=above]') ? across.bottom : across.top;
      others.push(said, { ...across, top: y, bottom: y });
    }
    const free = freePlace(
      line,
      dots.findIndex((dot) => dot.matches('[data-now]')),
      { width: amount.offsetWidth, height: parseFloat(getComputedStyle(amount).fontSize) },
      { left: 0, top: -8, right: boxOf(chart).right, bottom: plot.offsetHeight },
      others,
    );
    amount.style.setProperty('--_dx', `${free ? free.x - amount.offsetWidth / 2 : 0}px`);
    amount.style.setProperty('--_dy', `${free?.y ?? 0}px`);
    amount.style.setProperty('--_shown', free ? 'visible' : 'hidden');
  };
  const watch = new ResizeObserver(place);
  watch.observe(plot);
  watch.observe(amount);
  return () => watch.disconnect();
}
