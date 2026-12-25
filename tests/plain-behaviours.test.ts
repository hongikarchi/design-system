// @vitest-environment node
/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from 'vitest';

// A project without React takes the behaviour of one part (issue #429): the file of its name in src/lib/ui/ or its
// behaviours/<topic>/ and these few, no registry, no sample and no React. Imported, it does nothing: `document` is not
// there in this test.

const FLOAT = ['dom', 'float', 'press-focus'];

test.each([
  ['select', 'wireSelect', [...FLOAT, 'uncut-list']],
  ['menu', 'wireMenu', FLOAT],
  ['tabs', 'wireTabs', ['dom']],
  ['radios', 'wireRadios', ['dom']],
  ['pick', 'wirePick', ['dom']],
  ['layer', 'wireLayers', ['above-keyboard', 'dom', 'refused-field', 'second-press']],
  ['messages', 'toast', ['dom', 'icons']],
  ['behaviours/form/checkbox', 'wireCheckbox', ['dom']],
  ['behaviours/form/slider', 'wireSlider', ['dom']],
  ['behaviours/form/number-stepper', 'wireNumberStepper', ['dom']],
  ['behaviours/form/number-field', 'wireNumberField', ['dom', 'icons', 'number-text']],
  ['behaviours/form/file-upload', 'wireFileUpload', ['dom', 'dropped-files', 'icons']],
])('%s.ts gives %s and stands on few files', async (name, given, others) => {
  const files = new Set([name]); // the loop goes on over what it adds
  for (const file of files)
    for (const [, to] of fs
      .readFileSync(`src/lib/ui/${file}.ts`, 'utf8')
      .matchAll(/(?:from|import) '([^']+)'/g))
      files.add(path.posix.join(path.posix.dirname(file), to!));
  expect([...files].sort()).toEqual([name, ...others].sort());

  expect(globalThis.document).toBeUndefined();
  const url = pathToFileURL(`src/lib/ui/${name}.ts`).href;
  const module = (await import(/* @vite-ignore */ url)) as Record<string, unknown>;
  expect(module[given]).toBeTypeOf('function');
});

test('above-keyboard.ts and icons.ts import nothing: a project takes them alone', () => {
  for (const file of ['above-keyboard', 'icons'])
    expect(fs.readFileSync(`src/lib/ui/${file}.ts`, 'utf8')).not.toMatch(
      /^import|^export .* from /m,
    );
});
