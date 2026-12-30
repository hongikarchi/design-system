import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { registryVariants, rootOf } from '../../lib/catalog/markup';
import { LayoutNumber } from './LayoutNumber';

const sample = (p: Record<string, any>) => (
  <LayoutNumber note="숫자가 무엇인지 한 줄" {...p}>
    1,280
  </LayoutNumber>
);
/** The registry's number inside its specimen page, from its own root to its end. */
const own = (html: string) => {
  const at = html.indexOf('<div class="layout-number"');
  return html.slice(at, html.indexOf('</div>', at) + 6);
};

test('every variant is the registry number, root and inner markup', () => {
  // `frame` and `mode` are written on the page, not the number: the number is the same in each, and takes neither.
  for (const v of registryVariants('number')) {
    const got = renderToStaticMarkup(sample({}));
    expect(rootOf(got)).toEqual(rootOf(own(v.html)));
    expect(got).toBe(own(v.html));
  }
});
