import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, registryVariants } from '../../lib/catalog/markup';
import { DropdownMenu, DropdownMenuItem } from '../dropdown-menu/DropdownMenu';
import { Kebab } from '../kebab/Kebab';
import { GridView, GridViewTile } from './GridView';

const pic = (
  <svg className="ui-pic" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true" />
);
const tiles = (state?: 'default' | 'hover' | 'selected') => [
  <GridViewTile key="a" thumbnail={pic}>
    배치도
  </GridViewTile>,
  <GridViewTile key="b" thumbnail={pic} state={state}>
    1층 평면도
  </GridViewTile>,
];

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="pick" and data-current are the registry's hooks for UI.init's pick; in React the current tile is the
  // caller's state, given to GridViewTile as `selected` (ADR-005, "Behaviour").
  expect(
    matchRegistry('grid-view', (p) => <GridView {...p}>{tiles(p.state)}</GridView>, {
      ignoreData: ['ui', 'current'],
    }),
  ).toEqual([]);
});

test('a tile is the registry tile: the picture in its frame, then the name', () => {
  const want = registryVariants('grid-view')[0]!
    .html.match(/<button.*?<\/button>/)![0]
    .replace(' data-pick', '');
  expect(renderToStaticMarkup(<GridViewTile thumbnail={pic}>배치도</GridViewTile>)).toBe(want);
});

test('the selected tile is current and a shown state sits on its tile', () => {
  const html = renderToStaticMarkup(
    <GridViewTile selected state="selected">
      배치도
    </GridViewTile>,
  );
  expect(html).toContain('data-state="selected"');
  expect(html).toContain('aria-current="true"');
});

test('a tile with a menu stands in a cell, the menu beside the button and not in it', () => {
  const plain = renderToStaticMarkup(
    <GridViewTile thumbnail={pic} className="mine" id="a">
      배치도
    </GridViewTile>,
  );
  const menu = (
    <DropdownMenu align="end" trigger={<Kebab size="s" aria-label="배치도 메뉴" />}>
      <DropdownMenuItem>이름 바꾸기</DropdownMenuItem>
    </DropdownMenu>
  );
  const html = renderToStaticMarkup(
    <GridViewTile thumbnail={pic} className="mine" id="a" menu={menu}>
      배치도
    </GridViewTile>,
  );
  expect(html).toBe(
    `<div class="ui-grid-view__cell">${plain}<span class="ui-grid-view__menu">${renderToStaticMarkup(menu)}</span></div>`,
  );
  // a menu that is not there now keeps the cell, so the tile's button (and the focus on it) stays when it comes
  expect(
    renderToStaticMarkup(
      <GridViewTile thumbnail={pic} className="mine" id="a" menu={false}>
        배치도
      </GridViewTile>,
    ),
  ).toBe(`<div class="ui-grid-view__cell">${plain}</div>`);
});
