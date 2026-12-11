import { expect, test } from 'vitest';
import { pageFor } from '../src/pages/route';

test('the address picks the page', () => {
  expect(pageFor('/')).toBe('catalog');
  expect(pageFor('/catalog')).toBe('catalog');
  expect(pageFor('/templates')).toBe('templates');
  expect(pageFor('/templates/')).toBe('templates');
});
