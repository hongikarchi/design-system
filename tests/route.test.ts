import { expect, test } from 'vitest';
import { pageFor } from '../src/pages/route';

test('the address picks the page', () => {
  expect(pageFor('/')).toBe('catalog');
  expect(pageFor('/catalog')).toBe('catalog');
  expect(pageFor('/templates')).toBe('templates');
  expect(pageFor('/templates/')).toBe('templates');
  expect(pageFor('/wireframes')).toBe('wireframes');
  expect(pageFor('/sitemap')).toBe('sitemap');
  expect(pageFor('/app')).toBe('app');
  expect(pageFor('/app/values')).toBe('app');
  expect(pageFor('/apple')).toBe('catalog');
});
