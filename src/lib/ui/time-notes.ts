/* time-notes.ts: the numbered marks of a chart over time (`line-chart`, `stacked-areas`): an upright line at a time, its
   number over the plot, and its words beside the number or, where they do not all fit, in a list under the chart. */

/** Something that was done at a time of the chart, and may be why it changed. */
export interface TimeNote {
  /** `YYYY-MM` or `YYYY-MM-DD`: one of the chart's times, or a day between two of them, which stands at its own place
      there. A day in a chart of months stands on its month, one in the week that the last point begins on that point. */
  month: string;
  /** What was done, in a few words (새 메뉴). */
  words: string;
  /** The number it has elsewhere on the page, where the chart shows only some of a list; else they count from 1. */
  number?: number;
}

/** Places in percent, each at its own or moved as little as keeps them one step (`--_step`) apart, in order and inside:
    half from a pass down, half from a pass back up, both of which keep the step. `--_p` is a percent of the way. */
export function spread(at: number[]): string[] {
  const n = at.length;
  const moved = (i: number, k: number) => `${at[k]} * var(--_p) + ${i - k} * var(--_step)`;
  const all = (i: number, from: number, to: number) =>
    at.slice(from, to).map((_, j) => moved(i, from + j));
  return at.map((_, i) => {
    const [down, up] = [all(i, 0, i + 1), all(i, i, n)];
    const mean = `(max(${down.join(', ')}) + min(${up.join(', ')})) / 2`;
    return `clamp(${i} * var(--_step), ${mean}, 100 * var(--_p) - ${n - 1 - i} * var(--_step))`;
  });
}

/** Where a time stands among those of a chart: 2 on the third, 2.5 half way to the fourth; -1 outside them. */
function placeOf(month: string, times: string[]): number {
  const own = times.indexOf(month);
  const at = own < 0 ? times.indexOf(month.slice(0, 7)) : own;
  const days = times.some((t) => t.length > 7);
  if (at >= 0 || (days && month.length < 8)) return at; // a month has no one place among days
  const [time, all] = [Date.parse(month), times.map((t) => Date.parse(t))];
  const next = all.findIndex((t) => t > time);
  if (next > 0) return next - 1 + (time - all[next - 1]!) / (all[next]! - all[next - 1]!);
  const last = all.length - 1;
  return next < 0 && days && time - all[last]! < all[last]! - all[last - 1]! ? last : -1;
}

/** The notes that stand in the times of a chart, in order, each with its number and its place; `at` is the time it stands
    on or after. */
export function noteFigure(notes: TimeNote[], times: string[]) {
  const n = times.length;
  const found = notes
    .map((note) => ({ ...note, at: placeOf(note.month, times) }))
    .filter((note) => note.at >= 0)
    .sort((a, b) => a.at - b.at || a.month.localeCompare(b.month));
  const x = found.map(({ at }) => Number((n > 1 ? (at / (n - 1)) * 100 : 100).toFixed(2)));
  return spread(x).map((place, i) => {
    const { number = i + 1, words, month, at } = found[i]!;
    const date = month.replaceAll('-', '.');
    return {
      number,
      x: x[i]!,
      place,
      words,
      date,
      at: Math.floor(at),
      tip: `${date}\n${words}`,
      said: `${number}번 표시, ${date} ${words}`,
    };
  });
}

/** On which side of its number the words of each note stand, so that they meet no other number, no other words and no
    edge; nothing where they do not all find room. In px: `at` the middle of each number, `half` of its width. */
export function besideNotes(
  at: number[],
  widths: number[],
  half: number,
  [left, right]: [number, number],
): ('left' | 'right')[] | undefined {
  const AIR = 8;
  const end = (i: number) => (i + 1 < at.length ? at[i + 1]! - half - AIR : right);
  if (at.every((x, i) => x + half + widths[i]! <= end(i))) return at.map(() => 'right');
  /* to the left where that is free leaves the most room for those that follow */
  let taken = left;
  const sides: ('left' | 'right')[] = [];
  for (const [i, x] of at.entries()) {
    if (x - half - widths[i]! >= taken) sides.push('left');
    else if (x + half + widths[i]! <= end(i)) sides.push('right');
    else return undefined;
    taken = (sides[i] === 'right' ? x + half + widths[i]! : x + half) + AIR;
  }
  return sides;
}

/** Puts the words of the notes beside their numbers where all of them fit, now and whenever the chart changes its size;
    else the list under the chart has them, or that of the page. Gives back what ends it. */
export function placeNotes(chart: HTMLElement): (() => void) | undefined {
  const marks = [...chart.querySelectorAll<HTMLElement>('.ui-line-chart__marks > span')];
  if (!marks.length || typeof ResizeObserver === 'undefined') return;
  const place = () => {
    const box = chart.getBoundingClientRect();
    const scale = box.width / chart.offsetWidth;
    if (!scale) return; // not drawn
    const numbers = marks.map((m) => m.querySelector('b')!);
    const words = marks.map((m) => m.querySelector('em')!);
    const half = numbers[0]!.offsetWidth / 2;
    /* a page that lists them itself has the words there, and the numbers alone here */
    const sides =
      chart.dataset.notes === 'page'
        ? undefined
        : besideNotes(
            numbers.map((b) => (b.getBoundingClientRect().left - box.left) / scale + half),
            words.map((w) => w.scrollWidth + 4),
            half,
            [0, chart.offsetWidth],
          );
    chart.toggleAttribute('data-beside', !!sides);
    words.forEach((w, i) => (sides ? (w.dataset.side = sides[i]) : delete w.dataset.side));
  };
  const watch = new ResizeObserver(place);
  watch.observe(chart);
  for (const m of marks) watch.observe(m.querySelector('em')!);
  return () => watch.disconnect();
}
