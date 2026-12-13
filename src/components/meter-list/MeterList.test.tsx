import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { MeterList, type MeterRow } from './MeterList';

/** The registry's rows. */
const items: MeterRow[] = [
  { label: '건폐율', value: 54, max: 60, unit: '%', scale: 100 },
  { label: '용적률', value: 212, max: 250, unit: '%', scale: 300 },
  { label: '높이', value: 31, max: 28, unit: 'm', scale: 40 },
];

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('meter-list', (p) => <MeterList items={items} {...p} />)).toEqual([]);
});

test('the rows are the registry rows, each over or under its limit by its value', () => {
  for (const v of registryVariants('meter-list'))
    expect(renderToStaticMarkup(<MeterList items={items} {...v.changed} />)).toBe(v.html);
});
