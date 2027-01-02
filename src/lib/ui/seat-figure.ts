/* seat-figure.ts: the squares of `seat-squares`, one a seat, and their counts in words. The registry and the React
   component draw from the same answers. No DOM. */
import { fullAmount, shareWords } from './figures';

export interface SeatGiven {
  /** How many seats there are. Squares are drawn up to 40 of them; above that the counts stand alone. */
  of: number;
  /** How many are taken, also in part (11.5); null where it is not known. */
  taken: number | null;
  /** What is known of `taken` where it is null (3자리 미만): said in its place as it is. */
  known?: string;
  /** How many more are held and not yet settled (not paid). Left out where nobody holds a seat. */
  held?: number;
  /** How many it takes for it to go ahead (개강 8명). A held seat counts as one of them. */
  goal?: number;
  /** What those who have no seat are counted in (명). */
  unit?: string;
  /** What they are called here (결제함, 결제 기다림, 빈 자리); `needed` are the free seats up to the goal, `beyond` the
      taken ones past it. */
  names?: Partial<typeof NAMES>;
}
export type SeatKind =
  'taken' | 'beyond' | 'held' | 'needed' | 'free' | 'over' | 'unknown' | 'none';
/** One square: what it is, and where it is of several kinds, how far each goes, from left to right in percent. */
export interface Seat {
  kind: SeatKind;
  parts: { kind: SeatKind; from: number; to: number }[];
}

const MOST = 40;
const NAMES = {
  taken: '찬 자리',
  held: '잡아 둔 자리',
  free: '빈 자리',
  goal: '목표',
  needed: '그중 더 필요한 자리',
  beyond: '그중 목표를 넘은 자리',
};
const tidy = (n: number) => Number(n.toPrecision(12)); // no 0.30000000000000004

/** The squares of amounts that follow one another: one that several of them share counts as the last one's. */
const seatsOf = (amounts: [SeatKind, number][]): Seat[] => {
  let end = 0;
  const runs = amounts.map(([kind, n]) => ({ kind, from: end, to: (end = tidy(end + n)) }));
  return Array.from({ length: Math.ceil(end) }, (_, i) => {
    const here = runs
      .filter((r) => r.to > i && r.from < i + 1 && r.to > r.from)
      .map(({ kind, from, to }) => ({
        kind,
        from: tidy(Math.max(0, from - i) * 100),
        to: tidy(Math.min(1, to - i) * 100),
      }));
    return { kind: here.at(-1)!.kind, parts: here.length > 1 ? here : [] };
  });
};

export function seatFigure({
  of,
  taken,
  known = '모름',
  held,
  goal,
  unit = '명',
  names,
}: SeatGiven) {
  const called = { ...NAMES, ...names };
  const over = taken === null ? 0 : tidy(Math.max(0, taken + (held ?? 0) - of));
  /* those who were first have the seats; what is over has none */
  const sat = Math.min(of, taken ?? 0);
  const kept = tidy(Math.min(of - sat, held ?? 0));
  const free = tidy(of - sat - kept);
  const beyond = goal === undefined ? 0 : tidy(Math.max(0, sat - goal));
  const needed = goal === undefined ? 0 : tidy(Math.min(free, Math.max(0, goal - sat - kept)));
  const counts = (
    [
      ['taken', sat, true],
      ['beyond', beyond, beyond > 0],
      ['held', kept, held !== undefined],
      ['free', free, true],
      ['needed', needed, needed > 0],
    ] as const
  ).filter(([, , said]) => said);
  const keys: { kind: SeatKind; name: string; count: string }[] =
    taken === null
      ? [{ kind: 'unknown', name: `${called.taken} ${known}`, count: '' }]
      : [
          ...counts.map(([kind, n]) => ({ kind, name: called[kind], count: fullAmount(n) })),
          ...(over ? [{ kind: 'over' as const, name: `${fullAmount(over)}${unit} 넘침`, count: '' }] : []), // prettier-ignore
        ];
  const squares = seatsOf(
    taken === null
      ? [['unknown', of]]
      : [
          ['taken', tidy(sat - beyond)],
          ['beyond', beyond],
          ['held', kept],
          ['needed', needed],
          ['free', tidy(free - needed)],
        ],
  );
  /* in fives, two of them in a row where there are many: read without counting */
  const fives = (all: Seat[]) =>
    Array.from({ length: Math.ceil(all.length / 5) }, (_, i) => all.slice(i * 5, i * 5 + 5));
  const blocks = of > 20 ? 2 : 1;
  const row = Math.min(over, blocks * 5);
  const outside = seatsOf([
    ['over', row],
    ['none', tidy(Math.ceil(row) - row)],
  ]);
  const share = (n: number) => (of ? ` (${shareWords((n / of) * 100)})` : '');
  const aim = goal === undefined ? undefined : `${called.goal} ${fullAmount(goal)}`;
  const said = [
    `${fullAmount(of)}자리`,
    ...(aim ? [aim] : []),
    ...(taken === null
      ? [keys[0]!.name]
      : counts.map(([kind, n]) => `${called[kind]} ${fullAmount(n)}${share(n)}`)),
    ...(over ? [`${fullAmount(over)}${unit} 넘침`] : []),
  ];
  return {
    blocks,
    fives: of > MOST ? [] : fives(squares),
    beyond: of > MOST ? [] : fives(outside),
    count: { taken: taken === null ? known : fullAmount(taken), of: fullAmount(of) },
    aim,
    keys,
    said,
    table: {
      heads: ['이름', '자리'],
      rows: [
        ...keys.map(
          (k) =>
          k.kind === 'over'
            ? { name: '넘침', cells: [{ words: fullAmount(over, unit), long: false }] }
            : { name: k.kind === 'unknown' ? called.taken : k.name, cells: [{ words: k.count || known, long: false }] }, // prettier-ignore
        ),
        ...(goal === undefined
          ? []
          : [{ name: called.goal, cells: [{ words: fullAmount(goal), long: false }] }]),
        { name: '모든 자리', cells: [{ words: fullAmount(of), long: false }] },
      ],
    },
  };
}
