import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { Button } from '../button/Button';
import { FirstUseEmpty } from './FirstUseEmpty';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(
    matchRegistry('first-use-empty', (p) => (
      <FirstUseEmpty {...p} action={<Button size="s">첫 도면 올리기</Button>}>
        아직 올린 도면이 없습니다
      </FirstUseEmpty>
    )),
  ).toEqual([]);
});

test("the line and the action are the caller's; with no action there is no action row", () => {
  const html = renderToStaticMarkup(<FirstUseEmpty>아직 없습니다</FirstUseEmpty>);
  expect(html).toContain('<p class="ui-empty-state__text">아직 없습니다</p>');
  expect(html).not.toContain('ui-empty-state__action');
});
