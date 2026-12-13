/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { expect, test } from 'vitest';

// Every item's `tokens` list is what its stylesheet block uses, as scripts/sync-tokens.ts writes it. A list written by
// hand, or a stylesheet changed without running the tool, fails here with the files to sync; so does a crash of the
// tool, by its exit code and its error.
test('sync-tokens would change no topic file', () => {
  const r = spawnSync(process.execPath, ['scripts/sync-tokens.ts', '--check'], {
    encoding: 'utf8',
  });
  expect({ status: r.status, out: r.stdout + r.stderr }).toEqual({ status: 0, out: '' });
}, 60_000);
