import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { RankBars, RankBarsLegend, sharedScale, type RankRow } from './RankBars';

const rows = [
  { label: '묘목과 씨앗', value: 1240000, before: 980000 },
  { label: '흙과 거름', value: 860000, before: 1105000 },
  { label: '물뿌리개와 호스, 연결 부속', value: 415000, before: 390000 },
  { label: '울타리', value: 128000, before: 0 },
];
const rest = [
  { label: '묘목과 씨앗', value: 620000, before: 410000 },
  { label: '흙과 거름', value: 275000, before: -90000 },
  { label: '물뿌리개와 호스, 연결 부속', value: -145000, before: 60000 },
  { label: '울타리', value: -380000, before: -210000 },
];
const sample = ({
  before,
  belowZero,
  'below-zero': below = belowZero,
  unknown,
  unfinished,
  ...p
}: Record<string, any>) => {
  const all: RankRow[] = (below === 'true' ? rest : rows).map((r, i) => ({
    ...r,
    ...(unknown === 'true' && i === 2 && { value: null, known: '50만원 미만' }),
    ...(unknown === 'true' &&
      i === 3 && { value: null, reason: '영수증이 안 옴', before: undefined }),
    ...(unfinished === 'true' && i === 0 && { unfinished: true }),
  }));
  return (
    <RankBars
      unit="원"
      rows={before === 'false' ? all.map((r) => ({ ...r, before: undefined })) : all}
      {...p}
    />
  );
};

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

test('a row that is not known has its words and no bar, and no place for one without a mark', () => {
  const html = renderToStaticMarkup(
    <RankBars
      rows={[
        { label: '흙', value: 10 },
        { label: '물', value: null, known: '5 미만', before: 4 },
        { label: '씨앗', value: null, reason: '분실', unfinished: true },
      ]}
    />,
  );
  expect(html.match(/ui-rank-bars__bar"/g)).toHaveLength(1);
  expect(html.match(/ui-rank-bars__track"/g)).toHaveLength(2);
  expect(html).toContain('data-unknown="true">5 미만</b>');
  expect(html).toContain('data-unknown="true">모름: 분실</b>');
  expect(html).not.toContain('진행 중');
});

test('an amount below zero runs to the left of the line at zero', () => {
  const html = renderToStaticMarkup(
    <RankBars
      rows={[
        { label: '흙', value: 30 },
        { label: '물', value: -10 },
      ]}
    />,
  );
  expect(html).toContain('data-below="true" style="--_zero:25"');
  expect(html).toContain('style="--_run:75;--_from:25"');
  expect(html).toContain('style="--_run:25"');
  expect(html).toContain('−10');
});

test('on a shared scale the same amount is as long in every list', () => {
  const [a, b] = [[{ label: '흙', value: 10 }], [{ label: '물', value: 40, before: 50 }]];
  expect(renderToStaticMarkup(<RankBars rows={a} {...sharedScale(a, b)} />)).toContain(
    '--_run:20"',
  );
});
