import { expect, test } from 'vitest';
import { allFrames } from './frames';

test('every frame has a name of its own, by the scheme', () => {
  const names = allFrames.map((f) => f.name);
  expect(new Set(names).size).toBe(names.length);
  for (const n of names) expect(n).toMatch(/^page:[a-z-]+@pc$/);
});
