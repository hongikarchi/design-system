/* share-figure.ts: the tiles of `share-tiles`: which parts have one, where each stands and what it says; and, in the
   browser, which of them have room for their words. The registry and the React component draw from the same answers. */
import { fullAmount, huesOf, shortAmount, unknownWords, type Unknown } from './figures';
import type { Category } from './react';
import { widthOf } from './swing-figure';

/** One part of the whole. */
export interface SharePart extends Unknown {
  name: string;
  /** Its hue in every chart; by its place in the order given when left out. */
  category?: Category;
  /** Null where it is not known, with what is `known` of it and the `reason`. */
  value: number | null;
  /** Only the minimum is known: its amount and the sum say 이상, and so does its share, while the others' say 이하. */
  atLeast?: boolean;
}
/** The part the title speaks of. */
export interface ShareMark {
  name: string;
  /** What its frame means, under the tiles (줄여 볼 것). */
  words: string;
}
export interface ShareGiven {
  parts: SharePart[];
  /** After the amount in full (원, 잔). */
  unit?: string;
  mark?: ShareMark;
  /** How many tiles there are at most, twelve or fewer: the smallest parts past it are one tile, 그 밖 N개. */
  limit?: number;
}
/** How many tiles each row takes from what is left, and whether the row stands upright at its left side or lies along
    its top. */
export type TileCuts = { count: number; upright: boolean }[];

const MOST = 12;
/* the size the words are fitted to until the browser measures: the chart's own, in a wide panel */
const [WIDE, HIGH] = [560, 272];

const shareWords = (share: number, bound = '') =>
  bound && share < 100
    ? bound === ' 이하' && share < 0.5
      ? '1% 미만'
      : `${share < 0.5 || share > 99.5 ? Number(share.toFixed(1)) : Math.round(share)}%${bound}`
    : share < 0.5
      ? '1% 미만'
      : share > 99.5 && share < 100
        ? '99% 넘음'
        : `${Math.round(share)}%`;
/** An amount as short as it can be told beside its unit: 312만원, but 12,000만원. */
const amountIn = (v: number, unit: string) =>
  v < 1e4 || /^[천만억]/.test(unit) ? fullAmount(v, unit) : shortAmount(v) + unit;

/** Tiles whose areas are the amounts, in their order from the top left, as near to squares as their order allows; in
    percent of a place `aspect` times as wide as high. Where the cuts of the last time (`before`) still do about as well
    they are kept, so that a small change of the amounts moves no tile to another place. */
export function tileRects(amounts: number[], aspect: number, before?: TileCuts) {
  const sum = amounts.reduce((all, v) => all + v, 0) || 1;
  const areas = amounts.map((v) => (v / sum) * aspect);
  const draw = (kept?: TileCuts) => {
    const cuts: TileCuts = [];
    const rects: { x: number; y: number; w: number; h: number }[] = [];
    let [x, y, w, h] = [0, 0, aspect, 1];
    while (rects.length < areas.length) {
      const from = rects.length;
      const upright = kept?.[cuts.length]?.upright ?? w >= h;
      const side = upright ? h : w;
      const row = (n: number) => areas.slice(from, from + n);
      const deep = (n: number) => row(n).reduce((all, a) => all + a, 0) / side;
      /* the tile of a row that is furthest from a square */
      const worst = (n: number) =>
        Math.max(...row(n).map((a) => Math.max(deep(n) ** 2 / a, a / deep(n) ** 2)));
      let count = kept?.[cuts.length]?.count ?? 1;
      while (!kept && from + count < areas.length && worst(count + 1) <= worst(count)) count++;
      cuts.push({ count, upright });
      let at = 0;
      for (const a of row(count)) {
        const long = a / deep(count);
        rects.push(
          upright
            ? { x, y: y + at, w: deep(count), h: long }
            : { x: x + at, y, w: long, h: deep(count) },
        );
        at += long;
      }
      if (upright) [x, w] = [x + deep(count), w - deep(count)];
      else [y, h] = [y + deep(count), h - deep(count)];
    }
    const far = rects.reduce((all, r) => all + Math.max(r.w / r.h, r.h / r.w), 0);
    return { cuts, rects, far };
  };
  const fresh = draw();
  const same = before?.reduce((all, c) => all + c.count, 0) === amounts.length;
  const kept = same ? draw(before) : fresh;
  const { cuts, rects } = kept.far <= fresh.far * 1.25 ? kept : fresh;
  const places = (n: number) => Number(n.toFixed(3));
  return {
    cuts,
    rects: rects.map((r) => ({
      x: places((r.x / aspect) * 100),
      y: places(r.y * 100),
      w: places((r.w / aspect) * 100),
      h: places(r.h * 100),
    })),
  };
}

export function shareFigure({ parts, unit = '', mark, limit = MOST }: ShareGiven) {
  const sized = parts.filter((p): p is SharePart & { value: number } => (p.value ?? 0) > 0);
  const largest = [...sized].sort((a, b) => b.value - a.value);
  const most = Math.min(MOST, Math.max(2, limit));
  const rest = largest.length > most ? largest.slice(most - 1) : [];
  const named = parts.filter((p) => !rest.some((r) => r === p));
  const hues = huesOf(named);
  const sum = sized.reduce((all, p) => all + p.value, 0);
  const shareOf = (v: number) => (v / sum) * 100;
  const least = (all: SharePart[]) => all.some((p) => p.atLeast);
  const over = (all: SharePart[]) => (least(all) ? ' 이상' : '');
  /* the sum can only grow: a share of it shrinks, that of the one open part grows, and of two open ones nobody can say */
  const shareIn = (v: number, own: SharePart[]) =>
    shareWords(
      shareOf(v),
      !least(own)
        ? least(sized)
          ? ' 이하'
          : ''
        : least(sized.filter((p) => !own.includes(p)))
          ? ''
          : ' 이상',
    );
  const unsure = sized.filter((p) => p.atLeast).length > 1;
  const tiles = [
    ...largest.slice(0, largest.length - rest.length).map((p) => ({
      name: p.name,
      value: p.value,
      /* by the order given: a part keeps its colour when its place changes */
      category: hues[named.indexOf(p)]!.category,
      of: [p] as SharePart[],
      holds: [] as string[],
    })),
    ...(rest.length
      ? [
          {
            name: `그 밖 ${rest.length}개`,
            value: rest.reduce((all, p) => all + p.value, 0),
            category: 'rest',
            of: rest as SharePart[],
            holds: rest.map((p) => `${p.name} ${fullAmount(p.value, unit)}${over([p])}`),
          },
        ]
      : []),
  ];
  const { rects } = tileRects(
    tiles.map((t) => t.value),
    WIDE / HIGH,
  );
  const unknown = parts.filter((p) => p.value === null);
  const row = (p: SharePart) => ({
    name: p.name,
    cells: [
      {
        words: p.value === null ? unknownWords(p) : fullAmount(p.value, unit) + over([p]),
        long: p.value === null && !!p.reason,
      },
      { words: p.value && p.value > 0 ? shareIn(p.value, [p]) : '', long: false },
    ],
  });
  return {
    tiles: tiles.map((t, i) => {
      const share = shareIn(t.value, t.of);
      const marked = t.name === mark?.name;
      const amount = amountIn(t.value, unit) + over(t.of);
      const [w, h] = [(rects[i]!.w * WIDE) / 100 - 14, (rects[i]!.h * HIGH) / 100 - 14];
      /* words of 13px in lines of 17px, never broken inside a word */
      const lines = Math.ceil((widthOf(t.name) * 13) / w) + 2;
      const widest = Math.max(...[...t.name.split(' '), amount].map(widthOf)) * 13;
      const words = widest <= w && lines * 17 <= h ? 'full' : w > 4 && h > 4 ? 'number' : 'none';
      const said = [
        `${t.name} ${fullAmount(t.value, unit)}${over(t.of)} (${share})`,
        marked ? mark.words : '',
      ];
      return {
        ...rects[i]!,
        number: i + 1,
        name: t.name,
        amount,
        share,
        category: t.category,
        marked,
        part: Number(shareOf(t.value).toFixed(4)),
        words: words as 'full' | 'number' | 'none',
        said: [...said, ...t.holds].filter(Boolean).join('\n'),
      };
    }),
    mark: tiles.some((t) => t.name === mark?.name) ? mark!.words : undefined,
    /* no tile, but named: nothing, or under it */
    none: parts
      .filter((p) => p.value !== null && p.value <= 0)
      .map((p) => `${p.name} ${fullAmount(p.value!, unit)}`),
    unknown:
      unknown.length || unsure
        ? [
            ...unknown.map((p) => `${p.name} ${unknownWords(p)}`),
            ...(tiles.length ? ['몫은 아는 것만으로 셈'] : []),
          ].join(' · ')
        : undefined,
    table: {
      heads: ['이름', '값', '몫'],
      rows: [
        ...largest.map(row),
        ...parts.filter((p) => !sized.some((s) => s === p)).map(row),
        {
          name: unknown.length ? '아는 것의 합계' : '합계',
          cells: [
            { words: fullAmount(sum, unit) + over(sized), long: false },
            { words: sum ? '100%' : '', long: false },
          ],
        },
      ],
    },
  };
}

/* the cuts each chart was drawn with last, and how wide it was */
const drawn = new WeakMap<HTMLElement, { width: number; cuts: TileCuts }>();

/** Cuts the tiles to the real size of their place, now and whenever it changes, and has those that are too small for
    their words named in the list under them. Gives back what ends it. */
export function placeTiles(root: HTMLElement): (() => void) | undefined {
  const box = root.querySelector<HTMLElement>('.ui-share-tiles__tiles');
  if (!box?.children.length || typeof ResizeObserver === 'undefined') return;
  const tiles = [...box.children] as HTMLElement[];
  const rows = [...root.querySelectorAll<HTMLElement>('.ui-share-tiles__row[data-words]')];
  const amounts = tiles.map((t) => Number(t.style.getPropertyValue('--_part')));
  const say = (i: number, words: string) => {
    tiles[i]!.dataset.words = rows[i]!.dataset.words = words;
    rows[i]!.hidden = words === 'full';
  };
  const fits = (i: number, what: 'words' | 'number') => {
    const tile = tiles[i]!.firstElementChild!;
    const words = tile.querySelector<HTMLElement>(`.ui-share-tiles__${what}`)!;
    /* as much air at the right as at the left: the box in the tile, and the words in their box */
    const even = (outer: DOMRect, all: Element[]) => {
      const inner = all.map((e) => e.getBoundingClientRect());
      return inner.every((b) => outer.right - b.right > inner[0]!.left - outer.left - 0.1);
    };
    return (
      even(tile.getBoundingClientRect(), [words]) &&
      even(words.getBoundingClientRect(), [...words.children]) &&
      words.offsetHeight <= tile.clientHeight
    );
  };
  const place = () => {
    if (!box.offsetWidth) return; // not drawn
    tiles.forEach((_, i) => say(i, 'full'));
    const small = new Set<number>();
    /* a row more in the list can leave the tiles less height: again, until no other has to go there */
    for (let more = true; more;) {
      const width = box.clientWidth;
      const last = drawn.get(root);
      const { rects, cuts } = tileRects(
        amounts,
        width / box.clientHeight,
        last?.width === width ? last.cuts : undefined,
      );
      rects.forEach((r, i) => {
        for (const [key, v] of Object.entries(r)) tiles[i]!.style.setProperty(`--_${key}`, `${v}`);
      });
      const late = tiles.flatMap((_, i) => (small.has(i) || fits(i, 'words') ? [] : [i]));
      for (const i of late) {
        small.add(i);
        say(i, 'number');
      }
      more = late.length > 0;
      if (!more) drawn.set(root, { width, cuts });
    }
    for (const i of small) if (!fits(i, 'number')) say(i, 'none');
  };
  place();
  const watch = new ResizeObserver(place);
  watch.observe(root);
  return () => watch.disconnect();
}
