import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { RankBars, RankBarsLegend } from './RankBars';

const rows = [
  { label: '묘목과 씨앗', value: 1240000, before: 980000 },
  { label: '흙과 거름', value: 860000, before: 1105000 },
  { label: '물뿌리개와 호스, 연결 부속', value: 415000, before: 390000 },
  { label: '울타리', value: 128000, before: 0 },
];
const sample = ({ before, ...p }: Record<string, any>) => (
  <RankBars
    unit="원"
    rows={before === 'false' ? rows.map(({ label, value }) => ({ label, value })) : rows}
    {...p}
  />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('rank-bars', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('every variant is the registry markup', () => {
  for (const v of registryVariants('rank-bars'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="rank-bars"', '')),
    );
});

test("a row's own category, and what the marks are called", () => {
  const html = renderToStaticMarkup(
    <RankBars
      beforeLabel="지난해"
      rows={[
        { label: '흙', value: 10, category: 3 },
        { label: '물', value: 5, before: 20 },
      ]}
    />,
  );
  // the hue is given to parts by their class (ui.css, "Categories")
  expect(html).toContain('<li class="ui-rank-bars__row" data-category="3">');
  expect(html).toContain('aria-label="물 지난해 20" tabindex="0"');
  expect(renderToStaticMarkup(<RankBarsLegend>지난해</RankBarsLegend>)).toBe(
    '<span class="ui-rank-bars__legend"><i aria-hidden="true"></i>지난해</span>',
  );
});

test('an amount of nothing has no bar', () => {
  const html = renderToStaticMarkup(
    <RankBars
      rows={[
        { label: '흙', value: 10 },
        { label: '물', value: 0, before: 5 },
      ]}
    />,
  );
  expect(html.match(/ui-rank-bars__bar"/g)).toHaveLength(1);
});
