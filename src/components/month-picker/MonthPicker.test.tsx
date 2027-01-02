import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { MonthPicker } from './MonthPicker';

// The registry's sample: December 2026 chosen, with a fixed "now" so the picture does not change.
const sample = ({ limits, ...p }: Record<string, any>) => (
  <MonthPicker
    defaultValue="2026-12"
    now="2026-12"
    {...(limits === 'true' && { min: '2026-04', max: '2026-12' })}
    {...p}
  />
);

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

test('past the first and the last month nothing can be chosen, and the arrows stop', () => {
  const draw = (p: Record<string, any>) =>
    renderToStaticMarkup(<MonthPicker min="2025-11" max="2027-02" now="2027-05" {...p} />);
  const off = (html: string) => [
    html.match(/<button[^>]* disabled=""/g)?.length ?? 0,
    ...[...html.matchAll(/data-step="(-?1)"[^>]*aria-disabled="true"/g)].map((m) => m[1]),
  ];
  expect(off(draw({}))).toEqual([10, '1']); // this month is past the last one: its year is not shown
  expect(off(draw({ value: '2026-05' }))).toEqual([0]);
  expect(off(draw({ year: 2025 }))).toEqual([10, '-1']);
  expect(off(draw({ year: 2031 }))).toEqual([12, '1']); // the way back is open
  expect(draw({ form: 'row' })).toContain('data-value="2027-02"');
  expect(off(draw({ form: 'row' }))).toEqual([0, '1']);
  expect(off(draw({ form: 'row', value: '2026-12' }))).toEqual([0]);
});

test('the year shown follows the chosen month unless given', () => {
  expect(renderToStaticMarkup(<MonthPicker defaultValue="2025-03" now="2026-12" />)).toContain(
    '<b class="ui-tabular">2025</b>',
  );
  expect(renderToStaticMarkup(<MonthPicker value="2025-03" year={2027} />)).toContain(
    'data-year="2027"',
  );
});
