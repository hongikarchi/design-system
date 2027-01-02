import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { LineChart } from './LineChart';

const points = [641, 655, 702, 688, 731, 764, 752, 801, 836, 829, 878, 922].map((n, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  value: n * 1e4,
}));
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
  weeks: [310, 295, 342, 360, 351, 388, 402, 376, 415, 431].map((n, i) => ({
    month: new Date(Date.UTC(2026, 8, 7 + i * 7)).toISOString().slice(0, 10),
    name: `${37 + i}주`,
    value: n * 1e4,
  })),
};
const partly = points.map((m, i) => (i === 4 || i === 11 ? { ...m, atLeast: true } : m));
const done = [
  { month: '2026-04', words: '가게를 옮김' },
  { month: '2026-08', words: '온라인 주문을 받음' },
];
const ahead = points.map((m, i) => ({ ...m, forecast: i > 8 }));
const ranged = ahead.map((m, i) =>
  m.forecast ? { ...m, low: m.value - (i - 8) * 4e5, high: m.value + (i - 8) * 5e5 } : m,
);
const came = [-42, -51, -38, -24, 6, 11, 38, 47];
const sums = [-40, -44, -36, -22, -8, 8, 22, 36, 52, 66, 82, 96].map((n, i) => ({
  month: points[i]!.month,
  value: came[i] === undefined ? null : came[i] * 1e5,
  low: (n - 3 - i) * 1e5,
  high: (n + 3 + i * 2) * 1e5,
}));
const words = { high: '한 번씩 더', low: '그대로' };
const named = { high: '높으면', middle: '지금대로', low: '낮으면' };
const courses = (
  [
    ['물레', 5, [210, 224, 218, 240, 252, 247, 263, 271, 280, 288, 296, 305]],
    ['손빚기', 2, [180, 176, 185, 171, 168, 174, 166, 159, 162, 158, 155, 150]],
    ['유약', 3, [60, 72, 70, 85, 96, 104, 110, 123, 131, 140, 149, 160]],
    ['아이와 함께', 7, [0, 0, 0, 0, 24, 38, 45, 61, 58, 66, 74, 80]],
  ] as const
).map(([name, category, values]) => ({
  name,
  category,
  points: values.map((n, i) => ({
    month: points[i]!.month,
    value: n ? n * 1e4 : null,
    forecast: i > 8,
  })),
}));
const sample = ({
  forecast,
  sum,
  target,
  span,
  marks,
  least,
  series,
  area,
  category,
  ...p
}: Record<string, any>) => (
  <LineChart
    label="달마다 모은 돈"
    unit="원"
    points={
      spans[span] ??
      (sum === 'true'
        ? sums
        : forecast === 'all'
          ? ranged.slice(9)
          : forecast === 'range' || forecast === 'named'
            ? ranged
            : forecast === 'true'
              ? ahead
              : least === 'true'
                ? partly
                : points)
    }
    series={series === '4' || p.fill === 'plain' ? courses : undefined}
    zero={sum === 'true'}
    area={area === 'true'}
    category={category === 'true' ? 5 : undefined}
    rangeWords={sum === 'true' ? words : forecast === 'named' ? named : undefined}
    target={target === 'true' ? 1e7 : undefined}
    marks={
      marks === 'true'
        ? done
        : marks === 'page'
          ? done.map((n, i) => ({ ...n, number: 2 + i * 3 }))
          : undefined
    }
    notes={marks === 'page' ? 'page' : undefined}
    {...p}
  />
);

test('every variant is the registry markup', () => {
  for (const v of registryVariants('line-chart'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('every month says its amount in full, and the chart is one stop of the Tab key', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html).toContain('aria-label="2026.12 9,220,000원"');
  expect(html.match(/role="img"/g)).toHaveLength(12);
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});

test('the forecast goes on from the current month, and is told in words', () => {
  const html = renderToStaticMarkup(sample({ forecast: 'true' }));
  expect(html).toContain('aria-label="2026.10 예상 8,290,000원"');
  expect(html).toContain('<small>예상</small>');
  // the current month is the last that is no forecast
  expect(html).toMatch(/data-now="true" role="img" aria-label="2026\.09 8,360,000원" tabindex="0"/);
  const [known, ahead] = [...html.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]!.split(/(?=[ML])/));
  expect(known).toHaveLength(9);
  expect(ahead).toHaveLength(4);
  expect(ahead![0]!.slice(1)).toBe(known![8]!.slice(1));
});

test('a range opens from the current month, and says how low and how high', () => {
  const html = renderToStaticMarkup(sample({ forecast: 'range' }));
  expect(html).toContain(
    'aria-label="2026.12 예상 9,220,000원, 높으면 10,720,000원, 낮으면 8,020,000원"',
  );
  expect(html).toContain('높으면 <b>1,072만</b>');
  const [high, low] = [...html.matchAll(/__bound" d="M([^"]+)"/g)].map((m) => m[1]!.split('L'));
  expect(high).toHaveLength(4);
  expect(high![0]).toBe(low![0]);
  const table = renderToStaticMarkup(sample({ forecast: 'range', view: 'table', target: 'true' }));
  expect(table).toContain('낮으면');
  expect(table).toContain('<td data-type="num">8,020,000원</td>');
  // one of the two alone is no range
  const half = points.map((m, i) => ({ ...m, forecast: i > 8, low: 1 }));
  expect(renderToStaticMarkup(<LineChart label="돈" points={half} />)).not.toContain('__range');
});

test('the line of a range has the name the page gives it, in the chart, in what a month says and in the table', () => {
  const html = renderToStaticMarkup(sample({ forecast: 'named' }));
  expect(html).toContain('지금대로 <b>922만</b>');
  expect(html).toContain('aria-label="2026.12 지금대로 예상 9,220,000원, 높으면');
  expect(renderToStaticMarkup(sample({ forecast: 'named', view: 'table' }))).toContain('지금대로');
});

test('an expected amount that is one with an end of the range is written once, with both names', () => {
  const same = points.map((m, i) =>
    i > 8 ? { ...m, forecast: true, low: m.value, high: m.value + 1e5 } : m,
  );
  const html = renderToStaticMarkup(<LineChart label="돈" points={same} />);
  expect(html.match(/<b>922만<\/b>/g)).toHaveLength(1);
  expect(html).toContain('data-kind="forecast"');
  expect(html).toContain('예상·낮으면 <b>922만</b>');
});

test('several lines: each has its name and last amount, a month says them all, a gap is not joined', () => {
  const html = renderToStaticMarkup(sample({ series: '4' }));
  expect(html).toContain('아이와 함께 <b>80만</b>');
  expect(html).toContain(
    'aria-label="2026.02 물레 2,240,000원, 손빚기 1,760,000원, 유약 720,000원, 아이와 함께 없음"',
  );
  expect(html.match(/role="img"/g)).toHaveLength(12);
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
  const ahead = [...html.matchAll(/data-ahead="true" d="([^"]+)"/g)].map((m) => m[1]!);
  expect(ahead).toHaveLength(4);
  expect(ahead.every((d) => d.match(/M/g)!.length === 1 && d.match(/L/g)!.length === 3)).toBe(true);
  expect(renderToStaticMarkup(sample({ series: '4', view: 'table' }))).toContain('유약');
});

test('a ground from zero to the line has zero in the scale, and stops at a gap', () => {
  const gap = points.map((m, i) => (i === 5 ? { ...m, value: null } : m));
  const html = renderToStaticMarkup(<LineChart label="돈" points={gap} area />);
  expect(/__area" d="([^"]+)"/.exec(html)![1]!.match(/Z/g)).toHaveLength(2);
  expect(html).toContain('>0</span>');
});

test('a range under known months, with the words of the page, zero in the scale, and months that have it alone', () => {
  const html = renderToStaticMarkup(sample({ sum: 'true' }));
  expect(html).toContain(
    'aria-label="2026.02 −5,100,000원, 한 번씩 더 −3,900,000원, 그대로 −4,800,000원"',
  );
  expect(html).toContain(
    'data-dotless="true" role="img" aria-label="2026.12, 한 번씩 더 12,100,000원, 그대로 8,200,000원"',
  );
  expect(html.match(/data-zero="true"/g)).toHaveLength(1);
  expect(html.match(/__bound" data-known/g)).toHaveLength(2);
  expect(html).toContain('<b class="ui-line-chart__end" aria-hidden="true"');
  expect(html).not.toContain('예상');
  const [high] = [...html.matchAll(/__bound" data-known="true" d="M([^"]+)"/g)].map((m) =>
    m[1]!.split('L'),
  );
  expect(high).toHaveLength(12);
  const table = renderToStaticMarkup(sample({ sum: 'true', view: 'table' }));
  expect(table).toContain('한 번씩 더');
});

test('as a table, a month with a range alone has no amount yet; a gap before the last known one has none', () => {
  const points = [3, null, 5, null].map((value, i) => ({
    month: `2026-0${i + 1}`,
    value,
    low: 1,
    high: 9,
  }));
  const said = (last: object) =>
    [
      ...renderToStaticMarkup(
        <LineChart
          label="합"
          view="table"
          points={[...points.slice(0, 3), { ...points[3]!, ...last }]}
        />,
      ).matchAll(/아직 없음|없음|모름: [^<]+/g),
    ].map((m) => m[0]);
  expect(said({})).toEqual(['없음', '아직 없음']);
  expect(said({ reason: '안 셈' })).toEqual(['없음', '모름: 안 셈']);
});

test('where the last month is known, its amount stands among the ends of the range, in their order', () => {
  const known = sums.slice(0, 2); // −510만 came under the range
  const html = renderToStaticMarkup(<LineChart label="합" points={known} rangeWords={words} />);
  expect([...html.matchAll(/data-kind="(\w+)"/g)].map((m) => m[1])).toEqual(['high', 'low', 'now']);
  expect(html).not.toContain('ui-line-chart__end"');
});

test('months that are all to come are one stop of the Tab key, from the first', () => {
  const html = renderToStaticMarkup(sample({ forecast: 'all' }));
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
  expect(html).toMatch(/aria-label="2026\.10 예상[^"]*" tabindex="0"/);
  expect(html).not.toContain('data-now');
});

test('a target is on the scale of the amounts, and is read out in full', () => {
  const html = renderToStaticMarkup(
    <LineChart label="돈" unit="원" points={points} target={2e7} />,
  );
  expect(html).toContain('aria-label="돈, 목표 20,000,000원"');
  expect(Number(/__target"[^>]*--_y:([\d.]+)/.exec(html)![1])).toBeLessThan(
    Math.min(...[...html.matchAll(/--_y:([\d.]+);--_x/g)].map((m) => Number(m[1]))),
  );
});

test('no figure at all is an empty chart', () => {
  expect(renderToStaticMarkup(<LineChart label="빈 그래프" points={[]} />)).not.toMatch(
    /NaN|Infinity/,
  );
});

test('as a table it has every amount, the expected and the one to reach too', () => {
  const html = renderToStaticMarkup(sample({ view: 'table', forecast: 'true', target: 'true' }));
  expect(html.match(/<tr>/g)).toHaveLength(14); // the head, twelve months and the target
  expect(html).toContain('<th scope="row">2026.10</th><td data-type="num">예상 8,290,000원</td>');
  expect(html).toContain('<th scope="row">목표</th><td data-type="num">10,000,000원</td>');
  expect(html).toContain('tabindex="0"');
});

test('without its amounts the ends of the lines keep their names alone', () => {
  const html = (p: object) => renderToStaticMarkup(sample({ amounts: 'none', ...p }));
  expect(html({ forecast: 'true' })).not.toContain('__end"');
  expect(html({ forecast: 'true' })).toContain('aria-label="2026.12 예상 9,220,000원"');
  expect(html({ forecast: 'range' })).toMatch(/data-kind="high"[^>]*>높으면<\/span>/);
  expect(html({ series: '4' })).toMatch(/<\/svg>유약<\/span>/);
});

test('a mark says its words on its number, which is a stop of the Tab key of its own', () => {
  const html = renderToStaticMarkup(sample({ marks: 'page' }));
  expect(html).toContain('aria-label="2번 표시, 2026.04 가게를 옮김" tabindex="0"');
  expect(html).toContain('aria-label="5번 표시, 2026.08 온라인 주문을 받음" tabindex="-1"');
  expect(html.match(/tabindex="0"/g)).toHaveLength(2);
  // the list stays for a screen reader
  expect(html).toContain('data-notes="page"');
  expect(html).toContain('<ol class="ui-line-chart__notes" aria-label="표시한 일">');
});
