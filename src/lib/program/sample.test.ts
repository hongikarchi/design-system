import { expect, test } from 'vitest';
import { alsoChanges, resolve, sampleDiff, values, valuesOf } from './sample';

test('the sample values are the value files, resolved to the end', () => {
  expect(valuesOf('color').length).toBeGreaterThan(10);
  expect(valuesOf('space').length).toBeGreaterThan(3);
  for (const v of values) expect(v.resolved).not.toMatch(/var\(--raw/);
  expect(resolve('var(--space-1)')).toMatch(/px$/);
});

test('the sample change is a real line of the file', () => {
  const del = sampleDiff[0]!.lines.find((l) => l.kind === 'del')!;
  expect(del.text).toContain('--color-cta:');
  expect(alsoChanges.length).toBeGreaterThan(0);
});
