import { expect, test, vi } from 'vitest';
import { readAhead } from '../src/project/contents.ts';
import { readMany } from '../src/project/files.ts';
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
