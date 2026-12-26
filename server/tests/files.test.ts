import { expect, test, vi } from 'vitest';
import { readAhead } from '../src/project/contents.ts';
import { readJson, readMany } from '../src/project/files.ts';
import { tempFolder, write } from './fixture.ts';

const opened = vi.hoisted(() => ({ now: 0, most: 0 }));
vi.mock(import('node:fs/promises'), async (original) => {
  const real = await original();
  const readFile = async (at: string) => {
    opened.most = Math.max(opened.most, ++opened.now);
    return real.readFile(at).finally(() => (opened.now -= 1));
  };
  return { ...real, readFile: readFile as unknown as typeof real.readFile };
});

test.each([
  ['a character that cannot stand there', '{\n  "a": x,\n  "b": 1\n}\n', 2],
  [
    'the same in a long file',
    `{\n${'  "a": 1,\n'.repeat(500)}  "position 9": },\n  "b": 1\n}\n`,
    502,
  ],
  ['a comma too many in a list', '{\n  "a": [1,\n  ],\n  "b": 1\n}\n', 3],
  ['a comma too many', '{\n  "a": 1,\n}\n\n', 3],
  ['a word that is no value', '{\n  "a": trux\n}\n', 2],
  ['a line end inside a text', '{\n  "a": "b\n",\n  "c": 1\n}\n', 2],
  ['a second object', '{\n}\n{\n}\n', 3],
  ['an end too early', '{\n  "a": {\n    "b": 1\n  }', 4],
  ['the same behind a line end, the empty line counted', '{\n  "a": 1\n', 3],
])('a JSON file that does not parse is told with its line: %s', (_, text, line) => {
  const root = tempFolder();
  write(root, { 'a.json': text });
  expect(() => readJson(root, 'a.json')).toThrow(`a.json:${line} is not valid JSON.`);
});

test('never more than eight files are open, whatever is asked at the same time', async () => {
  const root = tempFolder();
  const files = Array.from({ length: 200 }, (_, i) => `${i}.txt`);
  write(root, Object.fromEntries(files.map((file) => [file, file])));
  write(root, { 'folder/a.txt': '' });
  const asked = [...files, 'gone.txt', 'folder'];
  const [first, second] = await Promise.all([
    readMany(root, asked),
    readMany(root, asked),
    readAhead(root, files),
  ]);
  expect(opened).toEqual({ now: 0, most: 8 });
  expect(first).toEqual(second);
  expect(first.get('199.txt')!.toString()).toBe('199.txt');
  expect([first.get('gone.txt'), first.get('folder')]).toEqual([null, null]);
});
