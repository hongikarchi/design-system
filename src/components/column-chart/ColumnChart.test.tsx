import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { ColumnChart, sharedScale } from './ColumnChart';

const months = (values: number[]) =>
  values.map((n, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, value: n * 1e4 }));
const spent = months([182, 164, 210, 195, 240, 176, 158, 221, 203, 187, 214, 171]);
const left = months([46, 71, -18, 22, -64, 58, 83, -31, 12, 47, 9, 66]);
const sample = ({ belowZero, 'below-zero': below = belowZero, ...p }: Record<string, any>) => (
  <ColumnChart
    label={below === 'true' ? '달마다 남은 돈' : '달마다 쓴 돈'}
    unit="원"
    points={below === 'true' ? left : spent}
    {...p}
  />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('column-chart', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('every variant is the registry markup', () => {
  for (const v of registryVariants('column-chart'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="column-chart"', '')),
    );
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
