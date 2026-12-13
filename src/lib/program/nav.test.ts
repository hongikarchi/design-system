import { expect, test } from 'vitest';
import { frameName, hrefOf, placeOf, projectIdOf } from './nav';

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

test('the open project and the chosen row ride in the address, not in the frame name', () => {
  const p = placeOf({ pathname: '/app/parts', search: '?project=competition&item=modal' });
  expect(p).toMatchObject({ screen: 'parts', project: 'competition', item: 'modal' });
  expect(hrefOf(p)).toBe('/app/parts?project=competition&item=modal');
  expect(frameName(p)).toBe('page:parts@pc');
});

test('a state drawn on a project of its own names that project', () => {
  expect(projectIdOf({ screen: 'overview' })).toBe('office-site');
  expect(projectIdOf({ screen: 'overview', state: 'no-design-system' })).toBe('exhibition');
  expect(projectIdOf({ screen: 'overview', state: 'root-missing' })).toBe('archive');
  expect(projectIdOf({ screen: 'map', state: 'rows' })).toBe('competition');
  expect(projectIdOf({ screen: 'values', project: 'competition' })).toBe('competition');
});
