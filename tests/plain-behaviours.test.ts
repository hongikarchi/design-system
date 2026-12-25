// @vitest-environment node
/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';

// A project without React takes the behaviour of one part (issue #429): the file of its name in src/lib/ui/ and these
// few beside it, no registry, no sample and no React. Imported, it does nothing: `document` is not there in this test.

const FLOAT = ['dom', 'float', 'press-focus'];

test.each([
  ['select', 'wireSelect', [...FLOAT, 'uncut-list']],
  ['menu', 'wireMenu', FLOAT],
  ['tabs', 'wireTabs', ['dom']],
  ['radios', 'wireRadios', ['dom']],
  ['pick', 'wirePick', ['dom']],
  ['layer', 'wireLayers', ['above-keyboard', 'dom', 'refused-field', 'second-press']],
  ['messages', 'toast', ['dom', 'icons']],
])('%s.ts gives %s and stands on few files', async (name, given, others) => {
  const files = new Set([name]); // the loop goes on over what it adds
  for (const file of files)
    for (const [, to] of fs
      .readFileSync(`src/lib/ui/${file}.ts`, 'utf8')
      .matchAll(/(?:from|import) '([^']+)'/g))
      files.add(path.posix.normalize(to!));
  expect([...files].sort()).toEqual([name, ...others].sort());

  expect(globalThis.document).toBeUndefined();
  const module = (await import(`../src/lib/ui/${name}.ts`)) as Record<string, unknown>;
  expect(module[given]).toBeTypeOf('function');
});

test('above-keyboard.ts and icons.ts import nothing: a project takes them alone', () => {
  for (const file of ['above-keyboard', 'icons'])
    expect(fs.readFileSync(`src/lib/ui/${file}.ts`, 'utf8')).not.toMatch(
      /^import|^export .* from /m,
    );
});
