import { expect, test } from 'vitest';
import { panelSpans } from './panel-spans';

test('each row has its two widths, twelve twelfths together, and the list begins anew', () => {
  const spans = Object.values(panelSpans(['7-5', '5-7', '2-1']));
  expect(spans).toEqual([7, 5, 5, 7, 8, 4, 7, 5, 5, 7, 8, 4]);
  expect(Object.keys(panelSpans([2]))[11]).toBe('--_12');
  expect(panelSpans([])).toEqual({});
});
