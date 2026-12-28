import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { LineChart } from './LineChart';

const points = [641, 655, 702, 688, 731, 764, 752, 801, 836, 829, 878, 922].map((n, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  value: n * 1e4,
}));
const sample = (p: Record<string, any>) => (
  <LineChart label="달마다 모은 돈" unit="원" points={points} {...p} />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('line-chart', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('every variant is the registry markup', () => {
  for (const v of registryVariants('line-chart'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="line-chart"', '')),
    );
});

test('every month says its amount in full, and the chart is one stop of the Tab key', () => {
  const html = renderToStaticMarkup(sample({}));
  expect(html).toContain('aria-label="2026.12 9,220,000원"');
  expect(html.match(/role="img"/g)).toHaveLength(12);
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
});

test('no figure at all is an empty chart', () => {
  expect(renderToStaticMarkup(<LineChart label="빈 그래프" points={[]} />)).not.toMatch(
    /NaN|Infinity/,
  );
});
