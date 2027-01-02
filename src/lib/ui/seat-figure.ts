/* seat-figure.ts: the squares of `seat-squares`, one a seat, and their counts in words. The registry and the React
   component draw from the same answers. No DOM. */
import { fullAmount } from './figures';

export interface SeatGiven {
  /** How many seats there are. Squares are drawn up to 40 of them; above that the counts stand alone. */
  of: number;
  /** How many are taken; null where it is not known. */
  taken: number | null;
  /** What is known of `taken` where it is null (3자리 미만): said in its place as it is. */
  known?: string;
  /** How many more are held and not yet settled (not paid). Left out where nobody holds a seat. */
  held?: number;
  /** What those who have no seat are counted in (명). */
  unit?: string;
  /** What the three are called here (결제함, 결제 기다림, 빈 자리). */
  names?: { taken?: string; held?: string; free?: string };
}
export type SeatKind = 'taken' | 'held' | 'free' | 'over' | 'unknown';

const MOST = 40;
const NAMES = { taken: '찬 자리', held: '잡아 둔 자리', free: '빈 자리' };

export function seatFigure({ of, taken, known = '모름', held, unit = '명', names }: SeatGiven) {
  const called = { ...NAMES, ...names };
  const asked = (taken ?? 0) + (held ?? 0);
  const over = taken === null ? 0 : Math.max(0, asked - of);
  /* those who were first have the seats; what is over has none */
  const sat = Math.min(of, taken ?? 0);
  const kept = Math.min(of - sat, held ?? 0);
  const counts: [Exclude<SeatKind, 'over' | 'unknown'>, number][] = [
    ['taken', sat],
    ...(held === undefined ? [] : [['held', kept] as ['held', number]]),
    ['free', of - sat - kept],
  ];
  const keys: { kind: SeatKind; name: string; count: string }[] =
    taken === null
      ? [{ kind: 'unknown', name: `${called.taken} ${known}`, count: '' }]
      : [
          ...counts.map(([kind, n]) => ({ kind, name: called[kind], count: fullAmount(n) })),
          ...(over ? [{ kind: 'over' as const, name: `${fullAmount(over)}${unit} 넘침`, count: '' }] : []), // prettier-ignore
        ];
  const squares: SeatKind[] =
    taken === null
      ? Array.from({ length: of }, () => 'unknown' as const)
      : counts.flatMap(([kind, n]) => Array.from({ length: n }, () => kind));
  /* in fives, two of them in a row where there are many: read without counting */
  const fives = (all: SeatKind[]) =>
    Array.from({ length: Math.ceil(all.length / 5) }, (_, i) => all.slice(i * 5, i * 5 + 5));
  const blocks = of > 20 ? 2 : 1;
  const beyond = Array.from({ length: Math.min(over, blocks * 5) }, () => 'over' as const);
  const share = (n: number) => (of ? ` (${Math.round((n / of) * 100)}%)` : '');
  const said = [
    `${fullAmount(of)}자리`,
    ...(taken === null
      ? [keys[0]!.name]
      : counts.map(([kind, n]) => `${called[kind]} ${fullAmount(n)}${share(n)}`)),
    ...(over ? [`${fullAmount(over)}${unit} 넘침`] : []),
  ];
  return {
    blocks,
    fives: of > MOST ? [] : fives(squares),
    beyond: of > MOST ? [] : fives(beyond),
    count: { taken: taken === null ? known : fullAmount(taken), of: fullAmount(of) },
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
        { name: '모든 자리', cells: [{ words: fullAmount(of), long: false }] },
      ],
    },
  };
}
