/* lines-figure.ts: several lines in one `line-chart`, each with its name at its end: where they run, and what a month says of
   them all. The registry and the React component draw from the same answers. No DOM. */
import {
  axisLines,
  axisWords,
  boundOf,
  dateWords,
  fullAmount,
  huesOf,
  KINDS,
  lineFigure,
  monthRows,
  unknownWords,
  type LinePoint,
  type LineSeries,
} from './figures';
import { spread } from './time-notes';

/** The ways a line may be broken, of which the first is whole. */
const DASHES = 6;

export function linesFigure(
  series: LineSeries[],
  unit = '',
  target?: number,
  { zero }: { zero?: boolean } = {},
) {
  const rows = monthRows(series);
  const known = (row: LinePoint[]) => row.filter((p) => p.value !== null);
  const values = rows.flatMap((row) => known(row).map((p) => p.value!));
  /* the highest at each time is a line of its own, with the least as its range: so the scale has them all in it */
  const figure = lineFigure(
    rows.map((row): LinePoint => {
      const all = known(row).map((p) => p.value!);
      const head = row.find((p) => p.name) ?? row[0]!;
      const one = { month: head.month, name: head.name };
      if (!all.length) return { ...one, value: null };
      const [low, high] = [Math.min(...all), Math.max(...all)];
      return { ...one, value: high, low, high, forecast: known(row).every((p) => p.forecast) };
    }),
    unit,
    target,
    { zero },
  );
  const scale = axisLines([
    ...values,
    ...(target === undefined ? [] : [target]),
    ...(zero ? [0] : []),
  ]);
  const [low, high] = [scale[0]!, scale.at(-1)!];
  const y = (v: number) => Number((((high - v) / (high - low)) * 100).toFixed(2));
  const write = axisWords(scale);
  const hues = huesOf(series);
  const lines = series.map((s, k) => {
    const points = rows.map((row) => row[k]!);
    const at = points.map((p, i) =>
      p.value === null
        ? undefined
        : { x: figure.marks[i]!.x, y: y(p.value), forecast: !!p.forecast },
    );
    const last = at.map(Boolean).lastIndexOf(true);
    /* from one time to the next; what is expected is a path of its own, that goes on from what is known */
    const pathOf = (ahead: boolean) =>
      at
        .map((p, i) => {
          const next = at[i + 1];
          return p && next && next.forecast === ahead ? `M${p.x} ${p.y}L${next.x} ${next.y}` : '';
        })
        .join('')
        .replaceAll(/L(\S+ [^ML]+)M\1(?=L)/g, 'L$1');
    return {
      name: s.name,
      category: hues[k]!.category,
      dash: k % DASHES,
      path: pathOf(false),
      forecast: pathOf(true),
      /* a dot at its end, and where a time stands alone between two gaps */
      dots: at.flatMap((p, i) => (p && (i === last || (!at[i - 1] && !at[i + 1])) ? [p] : [])),
      words: last < 0 ? '' : write.amount(points[last]!.value!) + boundOf(points[last]),
      y: at[last]?.y ?? 100,
    };
  });
  const ends = [...lines].sort((a, b) => a.y - b.y);
  return {
    ...figure,
    /* the one over them all is not drawn */
    path: '',
    end: undefined,
    forecast: undefined,
    range: undefined,
    series: lines,
    ends: spread(ends.map((e) => e.y)).map((place, i) => ({ ...ends[i]!, place })),
    spots: figure.spots.map((m) => {
      const row = rows[figure.marks.findIndex((own) => own.key === m.key)]!;
      const said = row.map((p, k) => {
        const kind = p.forecast && p.value !== null ? `${KINDS.forecast} ` : '';
        const amount =
          p.value === null ? unknownWords(p, '없음') : fullAmount(p.value, unit) + boundOf(p);
        return `${series[k]!.name} ${kind}${amount}`;
      });
      const date = dateWords(row.find((p) => p.name) ?? row[0]!);
      return {
        ...m,
        /* its dots are those of the lines */
        bare: true,
        words: `${date} ${said.join(', ')}`,
        tip: [date, ...said].join('\n'),
        side: m.x < 34 ? ('right' as const) : m.x > 66 ? ('left' as const) : ('top' as const),
      };
    }),
  };
}
