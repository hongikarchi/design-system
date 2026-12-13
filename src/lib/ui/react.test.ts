import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cx, dataProps, uiIcon } from './react';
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
