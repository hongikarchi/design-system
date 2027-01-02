import type { CSSProperties } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { MiniChart } from './MiniChart';

const points = (...values: (number | null)[]) =>
  values.map((value, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, value }));
const visits = [312, 330, 318, 365, 402, 391, 447, 498, 552, 540, 711, 1064];
const left = [46, 71, -18, 22, -64, 58, 83, -31, 12, 47, 9, 66];
const sample = ({
  form,
  unknown,
  belowZero,
  'below-zero': below = belowZero,
  gainLoss,
  'gain-loss': signs = gainLoss,
  height,
  category,
  light,
}: Record<string, any>) => {
  if (form === 'squares')
    return <MiniChart form={form} label="확인받은 도면" value={14} of={20} unit="장" />;
  const values = below === 'true' ? left : visits;
  return (
    <MiniChart
      style={light === 'true' ? ({ '--figure-light': 1 } as CSSProperties) : undefined}
      form={form}
      height={height}
      category={
        category === 'none' ? undefined : (category ?? (light === 'true' ? '1' : undefined))
      }
      gainLoss={signs === 'true'}
      label={below === 'true' ? '달마다 남은 돈' : '달마다 온 손님'}
      unit={below === 'true' ? '만원' : '명'}
      points={points(
        ...values.map((v, i) => (unknown === 'true' && (i === 3 || i === 4) ? null : v)),
      )}
    />
  );
};

test('every variant is the registry markup', () => {
  for (const v of registryVariants('mini-chart'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('every point says its time and amount, one of them the stop of the Tab key; where they are too close, one mark says the ends', () => {
  const html = renderToStaticMarkup(
    <MiniChart label="달마다 온 손님" unit="명" points={points(312, null, 1064)} />,
  );
  expect(html).toContain(
    'aria-label="달마다 온 손님, 2026.01 312명, 2026.03 1,064명, 모르는 값 1개"',
  );
  const points_ = html.slice(html.indexOf('ui-mini-chart__points'));
  expect(
    [...points_.matchAll(/aria-label="([^"]*)" tabindex="([^"]*)"/gi)].map((m) => [m[1], m[2]]),
  ).toEqual([
    ['2026.01 312명', '-1'],
    ['2026.02 모름', '-1'],
    ['2026.03 1,064명', '0'],
  ]);
  expect(html.match(/tabindex="0"/gi)).toHaveLength(2); // CSS shows one of the two
});
