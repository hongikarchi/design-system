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
const sample = ({ forecast, target, span, marks, least, ...p }: Record<string, any>) => (
  <LineChart
    label="달마다 모은 돈"
    unit="원"
    points={
      spans[span] ??
      (forecast === 'range'
        ? ranged
        : forecast === 'true'
          ? ahead
          : least === 'true'
            ? partly
            : points)
    }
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

test('a mark says its words on its number, which is a stop of the Tab key of its own', () => {
  const html = renderToStaticMarkup(sample({ marks: 'page' }));
  expect(html).toContain('aria-label="2번 표시, 2026.04 가게를 옮김" tabindex="0"');
  expect(html).toContain('aria-label="5번 표시, 2026.08 온라인 주문을 받음" tabindex="-1"');
  expect(html.match(/tabindex="0"/g)).toHaveLength(2);
  // the list stays for a screen reader
  expect(html).toContain('data-notes="page"');
  expect(html).toContain('<ol class="ui-line-chart__notes" aria-label="표시한 일">');
});
