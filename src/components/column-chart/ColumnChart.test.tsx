import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import type { NamedFigure } from '../../lib/ui/named-columns-figure';
import { ColumnChart, sharedScale } from './ColumnChart';

const months = (values: number[]) =>
  values.map((n, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, value: n * 1e4 }));
const spent = months([182, 164, 210, 195, 240, 176, 158, 221, 203, 187, 214, 171]);
const left = months([46, 71, -18, 22, -64, 58, 83, -31, 12, 47, 9, 66]);
const at = (year: number, month: number, day?: number) =>
  [year, month, day].flatMap((n) => (n ? [String(n).padStart(2, '0')] : [])).join('-');
const long = [
  97, 105, 88, 112, 120, 143, 131, 118, 126, 109, 135, 148, 122, 98, 117, 129, 140, 126,
];
const days = [12, 9, 14, 0, 7, 18, 16, 11, 13, 8, 0, 15, 19, 10];
const spans: Record<string, { month: string; value: number }[]> = {
  long: long.map((n, i) => ({
    month: at(i < 6 ? 2025 : 2026, ((i + 6) % 12) + 1),
    value: n * 1e4,
  })),
  days: days.map((n, i) => ({
    month: i < 5 ? at(2026, 11, 26 + i) : at(2026, 12, i - 4),
    value: n * 1e4,
  })),
};
const saved = months([752, 801, 836, 829, 878, 922]);
const series = [
  { name: '묘목', points: spent.slice(6) },
  {
    name: '흙과 거름',
    points: saved.map((m, i) => ({ month: spent[i + 6]!.month, value: m.value / 8 })),
  },
  { name: '울타리', points: left.slice(6).map((m) => ({ ...m, value: Math.abs(m.value) })) },
];
const gaps = spent.map((m, i) =>
  i === 2
    ? { ...m, value: null, reason: '영수증을 잃어버림' }
    : i === 3
      ? { ...m, value: null, known: '200만원 미만' }
      : m,
);
const coming = spent.map((m, i) => ({ ...m, unfinished: i === 9, forecast: i > 9 }));
const things: Record<string, NamedFigure[]> = {
  weekdays: [18, 24, 21, 37, 52, 88, 64].map((value, i) => ({
    name: '월화수목금토일'[i]!,
    value,
    mark: i === 5,
  })),
  before: [18, 24, 21, 37, 52].map((value, i) => ({
    name: '월화수목금'[i]!,
    value,
    before: [22, 19, 26, 35, 61][i],
    unfinished: i === 4,
  })),
  steps: [
    { name: '1시간 안', value: 46, mark: true },
    { name: '1~6시간', value: 31 },
    { name: '6~24시간', value: 12 },
    { name: '하루 넘게', value: null, known: '3명 미만' },
  ],
  of: [
    { name: '요가', value: 18, of: 20 },
    { name: '그림', value: 9, of: 16 },
    { name: '노래', value: 24, of: 30, mark: true },
    { name: '목공', value: null, known: '5명 미만', of: 12 },
    { name: '사진', value: 7, of: 10 },
  ],
  chosen: [18, 24, 21, 37, 52, 88, 64].map((value, i) => ({
    name: '월화수목금토일'[i]!,
    value,
    category: i > 4 ? 2 : 4,
    mark: i === 5 && 'category',
  })),
};
const ofThings: Record<string, string> = {
  weekdays: '요일마다 온 손님',
  of: '수업마다 온 사람',
  chosen: '요일마다 온 손님',
  before: '이번 주에 온 손님',
  steps: '답을 기다린 시간마다 사람 수',
};
const sample = ({
  belowZero,
  'below-zero': below = belowZero,
  series: many,
  axis,
  span,
  unknown,
  forecast,
  category,
  things: named,
  light,
  press,
  ...p
}: Record<string, any>) => (
  <ColumnChart
    style={light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
    things={things[named]}
    beforeLabel={named === 'before' ? '지난주' : undefined}
    ofLabel={named === 'of' ? '신청' : undefined}
    axis={axis === 'true'}
    series={
      many > 1
        ? series.slice(0, Number(many))
        : category === 'true'
          ? series.slice(0, 2).map((s, i) => ({ ...s, category: ([5, 2] as const)[i] }))
          : light === 'true' || press === 'true'
            ? series.slice(0, 2)
            : undefined
    }
    label={ofThings[named] ?? (below === 'true' ? '달마다 남은 돈' : '달마다 쓴 돈')}
    onSelect={press === 'true' ? () => {} : undefined}
    selected={press === 'true' ? '2026-10' : undefined}
    unit={things[named] ? '명' : '원'}
    points={
      spans[span] ??
      (unknown === 'true' ? gaps : forecast === 'true' ? coming : below === 'true' ? left : spent)
    }
    {...p}
  />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('column-chart', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('every variant is the registry markup', () => {
  for (const v of registryVariants('column-chart'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('months that are pressed are buttons, one stop of the Tab key, at the chosen one', () => {
  const html = renderToStaticMarkup(sample({ press: 'true' }));
  expect(html.match(/<button type="button" data-month="2026-/g)).toHaveLength(6);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
  expect(html).toMatch(/data-month="2026-10" aria-current="true"[^>]*tabindex="0"/i);
});

test('on a shared scale the same amount is as high in every chart', () => {
  const same = [{ month: '2026-12', value: 1e6 }];
  const scale = sharedScale(spent, left, same);
  const run = (points: typeof same) =>
    /--_run:([\d.]+)"[^>]*>(?=<[^>]*>2026\.12)/.exec(
      renderToStaticMarkup(<ColumnChart label="견줌" points={points} {...scale} />),
    )![1];
  expect(run(same)).toBe(run([{ month: '2026-11', value: -6e5 }, ...same]));
});

test('as a table it has a column a series, and says why a month is not known', () => {
  const html = renderToStaticMarkup(sample({ view: 'table', series: '3' }));
  expect(html.match(/<th data-type="num">/g)).toHaveLength(3);
  expect(html.match(/<td/g)).toHaveLength(18);
  expect(renderToStaticMarkup(sample({ view: 'table', unknown: 'true' }))).toContain(
    '모름: 영수증을 잃어버림',
  );
  expect(renderToStaticMarkup(sample({ view: 'table', forecast: 'true' }))).toMatch(
    /진행 중 [\d,]+원.*예상 [\d,]+원/,
  );
});

test('a column that is no month takes the hue of its category', () => {
  const html = renderToStaticMarkup(
    <ColumnChart
      label="요일마다 온 손님"
      things={[
        { name: '금', value: 52, category: 4 },
        { name: '토', value: 88 },
      ]}
    />,
  );
  expect(html.match(/data-category="4"/g)).toHaveLength(1);
});
