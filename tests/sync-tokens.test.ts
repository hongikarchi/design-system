/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';

// Every item's `tokens` list is what its stylesheet block uses, as scripts/sync-tokens.ts writes it. A list written by
// hand, or a stylesheet changed without running the tool, fails here with the files to sync.
test('sync-tokens would change no topic file', () => {
  let out = '';
  let failed = false;
  try {
    execFileSync(process.execPath, ['scripts/sync-tokens.ts', '--check'], { encoding: 'utf8' });
  } catch (e) {
    failed = true;
    out = String((e as { stdout?: string }).stdout ?? e);
  }
  expect(failed ? out : '').toBe('');
}, 60_000);
