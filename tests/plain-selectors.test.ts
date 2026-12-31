import { expect, test } from 'vitest';

/* Kept here and not beside the parts: a project takes the tests in `src/lib/ui` with them, and a test there that names
   every part would make each of them count as used, so that none could be deleted. */
const sources = import.meta.glob(
  ['../src/lib/ui/**/*.ts', '../src/components/**/*.{ts,tsx}', '!**/*.test.*'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

test('no selector has :scope inside :is() or :where(), for which happy-dom finds nothing', () => {
  expect(Object.keys(sources).length).toBeGreaterThan(100);
  const at = Object.keys(sources).filter((f) => /:(is|where)\([^)]*:scope/.test(sources[f]!));
  expect(at).toEqual([]);
});

const styles = import.meta.glob('../src/lib/ui/topics/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

test('no dash of a line is a calc() of bare numbers, for which Firefox draws the whole line (#783)', () => {
  const all = Object.values(styles).flatMap(
    (css) => css.match(/stroke-dash\w+:[^;]*calc\([^;]*/g) ?? [],
  );
  expect(all.length).toBeGreaterThan(0);
  expect(all.filter((line) => !/calc\([^;]*(px|rem|%)/.test(line))).toEqual([]);
});
