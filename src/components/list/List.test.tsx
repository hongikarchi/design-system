import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { List, ListItem } from './List';

const rows = (state?: 'default' | 'hover' | 'selected') => [
  <ListItem key="a" meta="A-001">
    배치도
  </ListItem>,
  <ListItem key="b" meta="A-101" state={state}>
    1층 평면도
  </ListItem>,
];

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="pick" and data-current are the registry's hooks for UI.init's pick; in React the current row is the
  // caller's state, given to ListItem as `selected`.
  expect(
    matchRegistry('list', (p) => <List {...p}>{rows(p.state)}</List>, {
      ignoreData: ['ui', 'current'],
    }),
  ).toEqual([]);
});

test('a row is the registry row: title, meta and chevron inside the row button', () => {
  const want = registryVariants('list')[0]!
    .html.match(/<li>.*?<\/li>/)![0]
    .replace(' data-pick', '');
  expect(renderToStaticMarkup(<ListItem meta="A-001">배치도</ListItem>)).toBe(want);
});

test('a selected row is current', () => {
  expect(renderToStaticMarkup(<ListItem selected>활동</ListItem>)).toContain('aria-current="true"');
});
