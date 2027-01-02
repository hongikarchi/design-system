/* heat-figure.ts: the cells of a `heat-grid`: the step of colour each stands on, what it says, and the lines where the
   sign turns; and its keys. The registry and the React component draw from the same answers. */
import {
  KINDS,
  amountIn,
  fullAmount,
  holdStop,
  shortAmount,
  unknownNote,
  type FigureScale,
  type Unknown,
} from './figures';

/** An amount, one that still runs (what there is so far), or what stands in an empty cell: null where it is not known
    (모름), what is known of it (3명 미만), or the reason there is none (휴무). `words` are the page's own for an amount
    (본전): they stand in the cell in its place, and the amount is still said on hover and in the table. `note` is what is
    said there after the amount, in place of `words`, where the cell has no room for it. `href` makes the cell a link, to
    what the amount is made of. */
export type HeatValue =
  | number
  | null
  | ({
      value: number | null;
      unfinished?: boolean;
      words?: string;
      note?: string;
      href?: string;
    } & Unknown)
  | (Unknown & { href?: string } & ({ known: string } | { reason: string }));
export interface HeatRow {
  name: string;
  /** One for each column, in order. */
  values: HeatValue[];
}
/** The cell of now, or the one the title speaks of, by the names of its row and column. */
export interface HeatMark {
  row: string;
  column: string;
  /** What its frame means, in the legend (지금). */
  words?: string;
}
export interface HeatGiven extends Partial<FigureScale> {
  columns: string[];
  rows: HeatRow[];
  /** After the amount in full (건, 만원). */
  unit?: string;
  /** What is under zero and what is over it (손해, 이익): two hues around zero in place of one. */
  sides?: [string, string];
  /** With `sides`: how many depths each has, in even steps from zero to the greatest. */
  depths?: 2 | 3 | 4;
  /** Every amount in the cells in this unit, which the legend then says once (단위 만원); by itself each is as short as it
      can be (9,000, 922만, 1.2억). */
  amountsIn?: '만' | '억';
  mark?: HeatMark;
}

const ONE = ['1', '2', '3', '4', '5'];
const TWO = ['low-2', 'low-1', 'mid', 'high-1', 'high-2'];
/** A step of colour: its tone and, where a side has more depths than the theme has colours, how deep between its two. */
interface Step {
  tone: string;
  deep?: number;
}
/** The step so many from zero, under it where that is negative. */
const sideStep = (step: number, depths: number): Step =>
  step && depths > 2
    ? {
        tone: step < 0 ? 'low' : 'high',
        deep: Number(((Math.abs(step) - 1) / (depths - 1)).toFixed(2)),
      }
    : { tone: TWO[2 + step]! };

/* What the legend says while the cells show their colour alone. A press on a link opens its page, so the amount of such a
   cell is told only by pointing at it or by the keys: `on` a device that has hover, and never by a tap on one without. */
const BARE = '칸이 좁아 색만 보임';
const bareHints = (linked: boolean, all: boolean): { words: string; on?: 'hover' | 'touch' }[] =>
  linked
    ? [
        { words: `${BARE}. 칸을 가리키거나 키보드로 옮겨 가면 수가 나옴`, on: 'hover' },
        { words: all ? BARE : `${BARE}. 링크가 아닌 칸은 누르면 수가 나옴`, on: 'touch' },
      ]
    : [{ words: `${BARE}. 칸을 누르거나 가리키면 수가 나옴` }];

const numberOf = (v: HeatValue | undefined) =>
  v && typeof v === 'object' && 'value' in v ? (v.value ?? v) : v;
const runs = (v: HeatValue | undefined) =>
  !!v && typeof v === 'object' && 'value' in v && v.value !== null && !!v.unfinished;
/** The page's own words for an amount that is known. */
const ownOf = (v: HeatValue | undefined) =>
  v && typeof v === 'object' && 'value' in v && v.value !== null ? v.words : undefined;
const moreOf = (v: HeatValue | undefined) =>
  v && typeof v === 'object' && 'value' in v && v.value !== null ? v.note : undefined;
const hrefOf = (v: HeatValue | undefined) => (v && typeof v === 'object' ? v.href : undefined);
const noteOf = (v: HeatValue | undefined) =>
  (v && typeof v === 'object' && unknownNote(v)) || '모름';

export function heatFigure({
  columns,
  rows,
  unit = '',
  sides,
  depths = 2,
  amountsIn,
  mark,
  min,
  max,
}: HeatGiven) {
  const short = (v: number) => (amountsIn ? amountIn(v, amountsIn) : shortAmount(v));
  const known = rows.flatMap((r) => r.values.map(numberOf)).filter((v) => typeof v === 'number');
  const low = min ?? Math.min(0, ...known);
  const high = max ?? Math.max(0, ...known);
  const far = Math.max(Math.abs(low), Math.abs(high));
  const plus = (v: number) => (sides && v > 0 ? '+' : '');
  const full = (v: number) => plus(v) + fullAmount(v, unit);
  const wordsOf = (given: HeatValue | undefined) => {
    const v = numberOf(given);
    return typeof v === 'number'
      ? [(runs(given) ? `${KINDS.unfinished} ` : '') + full(v), moreOf(given) ?? ownOf(given)]
          .filter(Boolean)
          .join(', ')
      : noteOf(given);
  };
  const stepOf = (v: number): Step => {
    if (!sides) {
      const step = Math.floor(((v - low) / (high - low || 1)) * 5);
      return { tone: ONE[Math.min(4, Math.max(0, step))]! };
    }
    /* as deep on both sides for as far from zero; only zero itself is the middle */
    return sideStep(
      Math.sign(v) * Math.min(depths, Math.ceil((Math.abs(v) / (far || 1)) * depths)),
      depths,
    );
  };
  const turns = (one: HeatValue | undefined, next: HeatValue | undefined) => {
    const [a, b] = [numberOf(one), numberOf(next)];
    return (
      !!sides && typeof a === 'number' && typeof b === 'number' && Math.sign(a) !== Math.sign(b)
    );
  };
  const shown = rows.some((r) => r.name === mark?.row) && columns.includes(mark!.column);
  const end = (v: number) => short(v) + (amountsIn ? '' : unit);
  const links = rows.flatMap((r) => columns.map((_, k) => hrefOf(r.values[k]) !== undefined));
  return {
    heads: columns.map((name) => ({ name, now: shown && mark!.column === name })),
    rows: rows.map((r, i) => ({
      name: r.name,
      now: shown && mark!.row === r.name,
      cells: columns.map((column, k) => {
        const v = numberOf(r.values[k]);
        const now = shown && mark!.row === r.name && mark!.column === column;
        const said = wordsOf(r.values[k]);
        const turn = [
          turns(r.values[k], r.values[k + 1]) && 'end',
          turns(r.values[k], rows[i + 1]?.values[k]) && 'below',
        ];
        return {
          ...(typeof v === 'number' ? stepOf(v) : { tone: 'none' }),
          own: !!ownOf(r.values[k]),
          /* what is known stands alone in the cell, without its reason */
          words:
            ownOf(r.values[k]) ?? (typeof v === 'number' ? plus(v) + short(v) : v?.known || said),
          said: now ? `${said}, ${mark!.words ?? '지금'}` : said,
          tip: `${r.name}, ${column}\n${said}`,
          href: hrefOf(r.values[k]),
          unfinished: runs(r.values[k]),
          turn: turn.filter(Boolean).join(' ') || undefined,
          now,
          /* the one stop of the Tab key */
          stop: shown ? now : i === 0 && k === 0,
        };
      }),
    })),
    legend: {
      ends: sides ?? [end(low), end(high)],
      steps: (sides
        ? Array.from({ length: 2 * depths + 1 }, (_, i) => sideStep(i - depths, depths))
        : ONE.map((tone): Step => ({ tone }))
      ).map((s) => ({ ...s, words: s.tone === 'mid' ? '0' : '' })),
      unit: amountsIn && `단위 ${amountsIn}${unit}`,
      mark: shown ? (mark!.words ?? '지금') : undefined,
      unfinished: rows.some((r) => r.values.some(runs)) ? KINDS.unfinished : undefined,
      bare: bareHints(links.some(Boolean), links.every(Boolean)),
    },
    /** The same figures for a table, every amount in full. */
    table: rows.map((r) => ({
      name: r.name,
      cells: columns.map((_, k) => {
        const [given, v] = [r.values[k], numberOf(r.values[k])];
        return {
          words: wordsOf(given),
          long: typeof v === 'number' ? !!moreOf(given) : !v?.known || !!v.reason,
          href: hrefOf(given),
        };
      }),
    })),
  };
}

/** The cell a key goes to from row `y` and column `x`, as [row, column]; nothing for another key. */
export function heatStep(key: string, y: number, x: number, rows: number, columns: number) {
  const to = {
    ArrowRight: [y, x + 1],
    ArrowLeft: [y, x - 1],
    ArrowDown: [y + 1, x],
    ArrowUp: [y - 1, x],
    Home: [y, 0],
    End: [y, columns - 1],
  }[key];
  const within = (n: number, count: number) => Math.min(count - 1, Math.max(0, n));
  return to && { row: within(to[0]!, rows), column: within(to[1]!, columns) };
}

/* what takes the focus in a cell: its link, or else the cell */
const stopOf = (cell: HTMLTableCellElement) => cell.querySelector('a') ?? cell;

/** Works the grid in its frame (`.ui-heat-grid__frame`): the keys, one stop of the Tab key, the marked cell brought into
    sight at first, and on which sides there is more to scroll to (data-scrolls). With data-narrow="fit" the cells show
    their colour alone (data-bare) where the numbers do not fit, but never in high contrast, which draws no colour. What it
    returns lets go of it. */
export function wireHeatGrid(frame: HTMLElement): () => void {
  const body = frame.querySelector('tbody')!;
  const root = frame.parentElement!;
  const cellOf = (e: Event) =>
    (e.target as Element).closest<HTMLTableCellElement>('tbody > tr > td');
  /* a browser counts a cell under the names that stay as in sight, so it is brought out from behind them here */
  const show = (cell: HTMLTableCellElement) => {
    const names = (cell.parentElement as HTMLTableRowElement).cells[0]!.getBoundingClientRect();
    const box = cell.getBoundingClientRect();
    const cue = parseFloat(getComputedStyle(frame).scrollPaddingRight) || 0;
    const over = box.right + cue - frame.getBoundingClientRect().right;
    if (box.left < names.right) frame.scrollLeft += box.left - names.right;
    else if (over > 0) frame.scrollLeft += Math.min(over, box.left - names.right);
  };
  const read = () => {
    const more = [
      frame.scrollLeft > 1 && 'start',
      frame.scrollLeft + frame.clientWidth < frame.scrollWidth - 1 && 'end',
    ];
    frame.dataset.scrolls = more.filter(Boolean).join(' ');
  };
  const fit = () => {
    if (root.dataset.narrow === 'fit') {
      delete root.dataset.bare;
      const over = frame.scrollWidth > frame.clientWidth + 1;
      if (over && !matchMedia('(forced-colors: active)').matches) root.dataset.bare = 'true';
    }
    read();
  };
  const onKey = (e: KeyboardEvent) => {
    const cell = cellOf(e);
    if (!cell || e.ctrlKey || e.metaKey || e.altKey) return;
    const row = cell.parentElement as HTMLTableRowElement;
    const columns = row.cells.length - 1;
    const to = heatStep(e.key, row.sectionRowIndex, cell.cellIndex - 1, body.rows.length, columns);
    if (!to) return;
    e.preventDefault();
    stopOf(body.rows[to.row]!.cells[to.column + 1]!).focus();
  };
  const onFocus = (e: FocusEvent) => {
    const cell = cellOf(e);
    if (!cell) return;
    holdStop([...body.querySelectorAll('td')].map(stopOf), stopOf(cell));
    show(cell);
  };
  frame.addEventListener('scroll', read, { passive: true });
  frame.addEventListener('keydown', onKey);
  frame.addEventListener('focusin', onFocus);
  const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
  sized?.observe(frame);
  sized?.observe(body);
  fit();
  const now = body.querySelector<HTMLTableCellElement>('td[data-now]');
  if (now) show(now);
  read();
  return () => {
    frame.removeEventListener('scroll', read);
    frame.removeEventListener('keydown', onKey);
    frame.removeEventListener('focusin', onFocus);
    sized?.disconnect();
  };
}
