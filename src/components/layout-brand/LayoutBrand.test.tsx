import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants, rootOf } from '../../lib/catalog/markup';
import { LayoutBrand } from './LayoutBrand';

/** The registry's logo slot on its sample page, from its own root to its end. */
const own = (html: string) => {
  const at = html.indexOf('<button type="button" class="layout-brand"');
  return html.slice(at, html.indexOf('</button>', at) + 9);
};
/** The two marks the sample furniture gives (src/lib/catalog/layout/sample.ts). */
const src = (html: string, which: string) =>
  new RegExp(`class="layout-brand__${which}" src="([^"]+)"`).exec(own(html))![1]!;
const sample = (html: string) => (
  <LayoutBrand
    ink={src(html, 'ink')}
    white={src(html, 'white')}
    inset={0.117}
    aria-label="사무소 마크"
  />
);
/** React writes a preload link for each picture before the markup; it is not the component's. */
const render = (html: string) => renderToStaticMarkup(sample(html)).replace(/<link[^>]*>/g, '');

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // The registry draws the mark on a sample page (div.layout-stage > section.layout-page), so its root is that
  // stage; every variant is compared from the mark's own root in the next test.
  const all = registryVariants('brand').map(
    (v) =>
      Object.entries(v.changed)
        .map(([k, x]) => `${k}=${x}`)
        .join(',') || 'defaults',
  );
  const html = registryVariants('brand')[0]!.html;
  expect(matchRegistry('brand', () => sample(html), { skip: all })).toEqual([]);
});

test('every variant is the registry mark, root and inner markup', () => {
  // `frame` and `mode` are written on the page, not the mark: the mark is the same in each, and takes neither.
  for (const v of registryVariants('brand')) {
    const got = render(v.html);
    expect(rootOf(got)).toEqual(rootOf(own(v.html)));
    expect(normalizeMarkup(got)).toBe(normalizeMarkup(own(v.html)));
  }
});

test('without a white mark the dark one stands in; without an inset there is no style', () => {
  expect(
    renderToStaticMarkup(<LayoutBrand ink="m.png" aria-label="마크" />).replace(/<link[^>]*>/g, ''),
  ).toBe(
    '<button type="button" class="layout-brand" data-slot="logo" aria-label="마크">' +
      '<img class="layout-brand__ink" src="m.png" alt=""/><img class="layout-brand__white" src="m.png" alt=""/></button>',
  );
});
