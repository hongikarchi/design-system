import { expect, test } from 'vitest';
import { allFrames } from './frames';
import { situations } from './sample';

test('every picture has a name of its own, and every sample situation is in one', () => {
  const ids = allFrames.map((f) => f.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(new Set(allFrames.flatMap((f) => f.sample ?? []))).toEqual(
    new Set(Object.keys(situations)),
  );
});
