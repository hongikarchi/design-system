import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { MonthPicker } from './MonthPicker';

// The registry's sample: December 2026 chosen, with a fixed "now" so the picture does not change.
const sample = (p: Record<string, any>) => (
  <MonthPicker defaultValue="2026-12" now="2026-12" {...p} />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="month-picker" is the hook of UI.init; stepping the year and choosing a month are React state here.
  expect(matchRegistry('month-picker', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('every variant is the registry markup: the year, the twelve months, this month and the chosen one', () => {
  for (const v of registryVariants('month-picker'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="month-picker"', '')),
    );
});

test('as a row it stands on the month chosen, or on this one, in words or in figures', () => {
  const row = (p: Record<string, any>) =>
    renderToStaticMarkup(<MonthPicker form="row" now="2027-04" {...p} />);
  expect(row({ value: '2027-03' })).toContain('>2027년 3월</b>');
  expect(row({})).toContain('data-value="2027-04"');
  expect(row({ dates: 'numbers' })).toContain('>2027.04</b>');
});

test('the year shown follows the chosen month unless given', () => {
  expect(renderToStaticMarkup(<MonthPicker defaultValue="2025-03" now="2026-12" />)).toContain(
    '<b class="ui-tabular">2025</b>',
  );
  expect(renderToStaticMarkup(<MonthPicker value="2025-03" year={2027} />)).toContain(
    'data-year="2027"',
  );
});
