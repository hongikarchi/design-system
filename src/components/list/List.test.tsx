import { expect, test } from 'vitest';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { List, ListItem, listRow } from './List';

const rows = (state?: 'default' | 'hover' | 'selected' | 'disabled') => [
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
  expect(live).not.toContain('data-state');
});

test('a row that cannot be chosen cannot be pressed, whatever the caller passes', () => {
  let pressed = 0,
    prevented = 0;
  const li = listRow(
    {
      disabled: true,
      type: 'submit',
      onClick: () => pressed++,
      onClickCapture: () => pressed++,
      'aria-disabled': false,
      children: '1층 평면도',
    },
    { row: 'button', lines: 'one' },
  ) as ReactElement<{ children: ReactElement<Record<string, any>> }>;
  const button = li.props.children.props;
  button.onClick?.({ preventDefault: () => prevented++ });
  button.onClickCapture?.({});
  expect([pressed, prevented]).toEqual([0, 1]);
  expect(button.type).toBe('button');
  expect(button['aria-disabled']).toBe(true);
});

/** the second row of a registry variant, with the hook of UI.init and the action's button left aside */
const secondRow = (key: string, value: string) =>
  registryVariants('list')
    .find((v) => v.changed[key] === value)!
    .html.match(/<li>.*?<\/li>/g)![1]!
    .replace(' data-pick', '')
    .replace(
      /<span class="ui-list__action">.*?<\/button><\/span>/,
      '<span class="ui-list__action"></span>',
    );

test('a plain row is not a button: a div with its own action at the end', () => {
  const html = renderToStaticMarkup(
    <List row="plain">
      <ListItem meta="A-101" action={<span />}>
        1층 평면도
      </ListItem>
    </List>,
  );
  const li = html.match(/<li>.*?<\/li>/)![0].replace('<span></span>', '');
  expect(li).toBe(secondRow('row', 'plain'));
  expect(li).not.toContain('<button');
  // the registry's action is one button of its own, not inside the row
  expect(registryVariants('list').find((v) => v.changed.row === 'plain')!.html).toMatch(
    /<div class="ui-list__row">(?:(?!<button).)*<span class="ui-list__action"><button/,
  );
});

test('with two lines the meta is under the title, and a row keeps its chevron', () => {
  const html = renderToStaticMarkup(
    <List lines="two">
      <ListItem meta="A-101">1층 평면도</ListItem>
    </List>,
  );
  expect(html.match(/<li>.*?<\/li>/)![0]).toBe(secondRow('lines', 'two'));
});

test('a selected row is current', () => {
  expect(renderToStaticMarkup(<ListItem selected>활동</ListItem>)).toContain('aria-current="true"');
});
