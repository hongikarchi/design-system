import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { KeyValueList, type KeyValueRow } from './KeyValueList';

/** The registry's fields, the last one left empty. */
const items: KeyValueRow[] = [
  { label: '도면 번호', value: 'A-101', mono: true },
  { label: '축척', value: '1:200', mono: true },
  { label: '고친 날', value: '2026.12.14', mono: true },
  { label: '검토 의견', value: '' },
];

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('key-value-list', (p) => <KeyValueList items={items} {...p} />)).toEqual([]);
});

test('the rows are the registry rows; an empty value is a dash', () => {
  for (const v of registryVariants('key-value-list'))
    expect(
      renderToStaticMarkup(<KeyValueList items={items} {...v.changed} />).replace(
        /data-empty=""/g,
        'data-empty',
      ),
    ).toBe(v.html);
});
