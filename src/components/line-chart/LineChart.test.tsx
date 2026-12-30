import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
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
};
const sample = ({ forecast, target, span, ...p }: Record<string, any>) => (
  <LineChart
    label="달마다 모은 돈"
    unit="원"
    points={
      spans[span] ??
      (forecast === 'true' ? points.map((m, i) => ({ ...m, forecast: i > 8 })) : points)
    }
    target={target === 'true' ? 1e7 : undefined}
    {...p}
  />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('line-chart', sample, { ignoreData: ['ui'] })).toEqual([]);
});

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
