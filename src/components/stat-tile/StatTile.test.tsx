import type { ReactNode } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { MiniChart } from '../mini-chart/MiniChart';
import { StatTile, type StatTileProps } from './StatTile';

/** The registry's sample, with the amount it writes for each change and the icon it draws. */
const amounts: Record<string, string> = { up: '+12', down: '−12', flat: '0' };
const visits = [312, 330, 318, 365, 402, 391, 447, 498, 552, 540, 711, 1064];
const chart = (height?: 'fill') => (
  <MiniChart
    height={height}
    label="달마다 온 손님"
    unit="명"
    points={visits.map((value, i) => ({
      month: `2026-${String(i + 1).padStart(2, '0')}`,
      value,
    }))}
  />
);
const sample = ({ icon, chart: drawn, ...p }: StatTileProps) => (
  <StatTile
    label="진행 중인 일"
    icon={icon === 'true' ? uiIcon('clock') : undefined}
    chart={drawn === 'true' ? chart() : drawn === 'fill' ? chart('fill') : undefined}
    unit="건"
    deltaContent={amounts[p.delta ?? 'up']}
    since="지난주보다"
    time="12.14 기준"
    {...p}
  >
    128
  </StatTile>
);

test('with the sample filled in, every variant is the registry markup', () => {
  for (const v of registryVariants('stat-tile'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed as StatTileProps)))).toBe(
      normalizeMarkup(v.html.replaceAll(/ data-ui="[^"]*"/g, '')),
    );
});

test('a number may break after its commas; one with a space or an element in it is left as it is', () => {
  const figure = (children: ReactNode) =>
    /figure">(.*?)<\/b>/.exec(renderToStaticMarkup(<StatTile>{children}</StatTile>))![1];
  expect(figure('1,234,567')).toBe('1,<wbr/>234,<wbr/>567');
  expect(figure(['1,234', '원'])).toBe('1,<wbr/>234원');
  expect(figure('1,234 / 5,678')).toBe('1,234 / 5,678');
  expect(figure(<i>1,234</i>)).toBe('<i>1,234</i>');
});

test('an icon that is left out by a condition is no icon', () => {
  for (const icon of [undefined, null, false])
    expect(renderToStaticMarkup(<StatTile label="도면" icon={icon} />)).not.toContain('data-icon');
  expect(renderToStaticMarkup(<StatTile icon={uiIcon('clock')} />)).toContain('data-icon="true"');
});

test('without an amount no change is shown', () => {
  expect(renderToStaticMarkup(<StatTile label="도면">12</StatTile>)).not.toContain(
    'ui-stat-tile__delta',
  );
});
