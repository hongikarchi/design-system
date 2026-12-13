import { expect, test } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { countText, cx, dataProps, uiIcon } from './react';
import { UI } from './ui';
import { icon } from './icons';

test('data props are written for the keys with a value', () => {
  expect(dataProps({ variant: 'primary', 'has-action': 'true', size: undefined })).toEqual({
    'data-variant': 'primary',
    'data-has-action': 'true',
  });
  expect(cx('a', false, undefined, 'b')).toBe('a b');
});

test('a React icon is the same svg as UI.icon', () => {
  expect(renderToStaticMarkup(uiIcon('check', 's'))).toBe(icon('check', 's'));
});

test('a count is shown as digits and read with its words, the same markup as UI.countWords', () => {
  const html = (c: Parameters<typeof countText>[0], label?: (n: number) => string) =>
    renderToStaticMarkup(createElement('b', null, countText(c, label)));
  expect(html(3)).toBe('<b><span class="ui-vh"> 3개</span><span aria-hidden="true">3</span></b>');
  expect(html(3)).toBe(`<b>${UI.countWords(3)}</b>`);
  expect(html('12', (n) => `도면 ${n}장`)).toBe(
    '<b><span class="ui-vh"> 도면 12장</span><span aria-hidden="true">12</span></b>',
  );
  expect(html(0)).toContain('<span class="ui-vh"> 0개</span>');
  // anything else is shown and read as given
  expect(html('많음')).toBe('<b>많음</b>');
  expect(html(Number.NaN)).toBe('<b>NaN</b>');
});
