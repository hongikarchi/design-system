import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { Select } from './Select';

const sizes = ['A3 가로', 'A3 세로', 'A1 가로'];

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui is the hook of UI.init; opening and closing are React state here, so the component leaves it out.
  expect(
    matchRegistry('select', (p) => <Select {...p} label="종이 크기" options={sizes} />, {
      ignoreData: ['ui'],
    }),
  ).toEqual([]);
});

test('the chosen value is shown and marked in the list, which is hidden while closed', () => {
  const html = renderToStaticMarkup(
    <Select label="종이 크기" options={sizes} defaultValue="A3 세로" />,
  );
  expect(html).toContain('<span class="ui-select__value" id="');
  expect(html).toMatch(/ui-select__value[^>]*>A3 세로</);
  expect(html).toMatch(/aria-selected="true" data-value="A3 세로"/);
  expect(html).toMatch(/role="listbox" hidden=""/);
});

test('an open list is shown', () => {
  const html = renderToStaticMarkup(<Select expanded="true" options={sizes} />);
  expect(html).toContain('aria-expanded="true"');
  expect(html).not.toContain('hidden=""');
});

test('a select without a visible label is named by aria-label', () => {
  const html = renderToStaticMarkup(<Select aria-label="용지" options={sizes} />);
  const id = /<span id="([^"]+)" hidden="">용지<\/span>/.exec(html)![1]!;
  expect(html).toContain(`aria-labelledby="${id} ${id.replace(/label$/, 'value')}"`);
  expect(html).toContain(`role="listbox" hidden="" aria-labelledby="${id}"`);
});
