import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { registryVariants, rootOf } from '../../lib/catalog/markup';
import { LayoutFacts } from './LayoutFacts';

const rows = Array.from({ length: 4 }, () => ({ key: '항목', value: '값' }));
const sample = (p: Record<string, any>) => <LayoutFacts head="묶음 이름" rows={rows} {...p} />;
/** The registry's table inside its specimen page, from its own root to its end. */
const own = (html: string) => {
  const at = html.indexOf('<dl class="layout-facts"');
  return html.slice(at, html.indexOf('</dl>', at) + 5);
};

test('every variant is the registry table, root and inner markup', () => {
  // `frame` and `mode` are written on the page, not the table: the table is the same in each, and takes neither.
  for (const v of registryVariants('facts')) {
    const { frame: _f, mode: _m, ...p } = v.changed;
    const got = renderToStaticMarkup(sample(p));
    expect(rootOf(got)).toEqual(rootOf(own(v.html)));
    expect(got).toBe(own(v.html));
  }
});

test('the key column takes a width when given', () => {
  expect(renderToStaticMarkup(<LayoutFacts rows={rows} keyWidth="8em" />)).toMatch(
    /^<dl class="layout-facts" style="--_key:8em">/,
  );
});
