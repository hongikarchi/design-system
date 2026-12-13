import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import catalog from '../../lib/catalog/catalog.json';
import { Icon } from './Icon';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('icon', (p) => <Icon name="file" {...p} />)).toEqual([]);
});

test('the whole svg is the registry render', () => {
  for (const v of registryVariants('icon'))
    expect(renderToStaticMarkup(<Icon name="file" {...v.changed} />).replace(/\/>/g, '>')).toBe(
      v.html.replace(/\/>/g, '>'),
    );
});

test('every icon in catalog.json draws, under its name', () => {
  const items = (catalog as unknown as { icons: { items: Record<string, { body: string }> } }).icons
    .items;
  for (const [name, { body }] of Object.entries(items))
    expect(renderToStaticMarkup(<Icon name={name} />)).toContain(body);
});

test('a named icon is an image; otherwise it is hidden', () => {
  expect(renderToStaticMarkup(<Icon name="search" aria-label="찾기" />)).toContain('role="img"');
  expect(renderToStaticMarkup(<Icon name="search" />)).toContain('aria-hidden="true"');
  expect(renderToStaticMarkup(<Icon name="search" aria-labelledby="t" />)).toContain('role="img"');
});
