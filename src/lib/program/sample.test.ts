import { expect, test } from 'vitest';
import {
  alsoChanges,
  projectOf,
  resolve,
  sampleDiff,
  valuePlace,
  values,
  valuesOf,
} from './sample';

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

test('every project id a state names is a sample project', () => {
  for (const s of ['no-design-system', 'root-missing', 'apply'])
    expect(projectOf({ screen: 'overview', state: s }).id).not.toBe('office-site');
  expect(projectOf({ screen: 'map', state: 'rows' }).layout).toBe('대응 파일');
  expect(projectOf({ screen: 'overview', state: 'no-design-system' }).noDesignSystem).toBe(true);
  expect(projectOf({ screen: 'overview', state: 'root-missing' }).missing).toBe(true);
});

test('a value opens at its group', () => {
  expect(valuePlace('--color-cta')).toEqual({ screen: 'values', item: '--color-cta' });
  expect(valuePlace('--space-4')).toEqual({ screen: 'values', item: '--space-4', state: 'space' });
});
