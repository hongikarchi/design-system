import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { SearchRow } from './SearchRow';

test('the root matches the registry at rest and open', () => {
  // data-ui is the hook of UI.init; open is what the word makes it
  expect(
    matchRegistry(
      'search-row',
      (p) => (
        <SearchRow
          placeholder="도면 찾기"
          defaultValue={(p as { expanded?: string }).expanded === 'true' ? '평면' : ''}
        />
      ),
      { ignoreData: ['ui'] },
    ),
  ).toEqual([]);
});

test('the button is named as the field, and the class goes to the row', () => {
  const html = renderToStaticMarkup(
    <SearchRow placeholder="할 일 찾기" className="mine">
      <i>필터</i>
    </SearchRow>,
  );
  expect(html).toMatch(/^<div class="ui-search-row mine" data-expanded="false">/);
  expect(html).toContain('<div class="ui-search-row__filters"><i>필터</i></div>');
  expect(html.match(/aria-label="할 일 찾기"/g)).toHaveLength(2);
  expect(html).toContain('class="ui-input"');
  // the button's name, seen on hover and focus and left out of what is read
  expect(html).toContain(
    '</button><span class="ui-tooltip" data-side="left" aria-hidden="true">할 일 찾기</span></span>',
  );
});
