import { expect, test } from 'vitest';
import { frameName, hrefOf, placeOf } from './nav';

test('an address names a place and back', () => {
  const p = placeOf({
    pathname: '/app/values',
    search: '?state=no-results&dialog=change&dstate=stale',
  });
  expect(p).toEqual({ screen: 'values', state: 'no-results', dialog: 'change', dstate: 'stale' });
  expect(hrefOf(p)).toBe('/app/values?state=no-results&dialog=change&dstate=stale');
  expect(placeOf({ pathname: '/app', search: '' }).screen).toBe('projects');
  expect(placeOf({ pathname: '/app/nowhere', search: '' }).screen).toBe('projects');
});

test('a place names its Figma frame', () => {
  expect(frameName({ screen: 'values' })).toBe('page:values@pc');
  expect(frameName({ screen: 'values', state: 'empty' })).toBe('page:values-empty@pc');
  expect(frameName({ screen: 'values', dialog: 'change', dstate: 'stale' })).toBe(
    'page:change-stale@pc',
  );
});
