import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { DueDate } from './DueDate';

/** The registry's day of each kind; its today is 2026-12-10. */
const days: Record<string, string> = {
  late: '2026-12-09',
  today: '2026-12-10',
  soon: '2026-12-13',
  later: '2026-12-24',
};
const sample = ({ when = 'late', ...p }: Record<string, any>) => (
  <DueDate date={days[when]!} today="2026-12-10" {...p} />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('due-date', sample)).toEqual([]);
});

test('the words worked out from the date are the registry’s', () => {
  for (const v of registryVariants('due-date'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(normalizeMarkup(v.html));
});

test('what is no day is shown as it is, with no day in words beside it', () => {
  const html = renderToStaticMarkup(<DueDate date="2026-12-25T09:00:00Z" today="2026-12-26" />);
  expect(html).toContain('>2026-12-25T09:00:00Z<');
  expect(html + renderToStaticMarkup(<DueDate date="" />)).not.toMatch(/title|NaN|지연/);
});

test('a page that counts in its own way gives the kind and the words', () => {
  const html = renderToStaticMarkup(
    <DueDate date="2026-12-14" today="2026-12-10" when="soon">
      2영업일 뒤
    </DueDate>,
  );
  expect(html).toContain('data-when="soon"');
  expect(html).toContain('>2영업일 뒤<');
});
