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

test('a row that cannot be chosen is the registry row: aria-disabled, the reason under the title, a lock', () => {
  const want = registryVariants('list')
    .find((v) => v.changed.state === 'disabled')!
    .html.match(/<li>.*?<\/li>/g)![1]!
    .replace(' data-pick', '');
  expect(
    renderToStaticMarkup(
      <ListItem meta="A-101" state="disabled" reason="다른 사람이 고치는 중">
        1층 평면도
      </ListItem>,
    ),
  ).toBe(want);
  // a live row: disabled without a picture state writes aria-disabled alone and stays focusable
  const live = renderToStaticMarkup(
    <ListItem disabled reason="다른 사람이 고치는 중">
      1층 평면도
    </ListItem>,
  );
  expect(live).toContain('aria-disabled="true"');
  expect(live).not.toMatch(/ disabled=""/);
});

test('a selected row is current', () => {
  expect(renderToStaticMarkup(<ListItem selected>활동</ListItem>)).toContain('aria-current="true"');
});
