import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BUILD } from '../scripts/program/rust-server.ts';

/* What a release is built with is named by its content: a name that can be moved to something else, a tag or a range,
   would change the program without a change here. A newer version is taken on purpose, with its commit looked up in the
   action's own repository. */

const workflows = globSync('.github/workflows/*.yml').map(
  (file) => [file, readFileSync(file, 'utf8')] as const,
);
const lines = (of: RegExp) =>
  workflows.flatMap(([file, text]) =>
    text
      .split('\n')
      .filter((line) => of.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  );

test('every action is named by its commit, with its version beside it', () => {
  const used = lines(/\buses:/).filter((line) => !/uses: \.\//.test(line));
  expect(used.length).toBeGreaterThan(20);
  for (const line of used)
    expect(line).toMatch(/uses: [\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
});

test('Cargo takes only what Cargo.lock names', () => {
  const { parts } = JSON.parse(readFileSync('structure.json', 'utf8')) as {
    parts: { check?: string | string[] }[];
  };
  const asked = [
    ...lines(/cargo (build|clippy|run|test)\b/),
    ...parts.flatMap((one) => one.check ?? []).filter((one) => /cargo (?!fmt)/.test(one)),
    BUILD.join(' '),
  ];
  expect(asked.length).toBeGreaterThan(5);
  for (const one of asked) expect(one).toContain('--locked');
});

test('the windows of today take only what their lock files name', () => {
  expect(readFileSync('scripts/program/build-mac.ts', 'utf8')).toContain(
    '--force-resolved-versions',
  );
  expect(readFileSync('scripts/program/build-windows.ts', 'utf8')).toContain(
    'RestoreLockedMode=true',
  );
});
