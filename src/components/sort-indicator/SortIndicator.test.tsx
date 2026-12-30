import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { registryVariants, rootOf } from '../../lib/catalog/markup';
import { SortIndicator } from './SortIndicator';

/** The registry's sort indicator inside its demo column header, from its own root on. */
const own = (html: string) => html.slice(html.indexOf('<span class="ui-sort-indicator"'));

test('every variant matches the registry arrow inside its demo header, root and inner markup', () => {
  for (const v of registryVariants('sort-indicator')) {
    const want = own(v.html);
    const got = renderToStaticMarkup(<SortIndicator {...v.changed} />);
    expect(rootOf(got)).toEqual(rootOf(want));
    expect(want.slice(0, got.length)).toBe(got);
  }
});
