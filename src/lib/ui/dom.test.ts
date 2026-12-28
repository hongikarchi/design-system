import { expect, test } from 'vitest';

const sources = import.meta.glob(['./**/*.ts', '../../components/**/*.{ts,tsx}', '!**/*.test.*'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

test('no selector has :scope inside :is() or :where(), for which happy-dom finds nothing', () => {
  expect(Object.keys(sources).length).toBeGreaterThan(100);
  const at = Object.keys(sources).filter((f) => /:(is|where)\([^)]*:scope/.test(sources[f]!));
  expect(at).toEqual([]);
});
