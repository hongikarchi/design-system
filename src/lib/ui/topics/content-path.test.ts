import { expect, test, vi } from 'vitest';
import { splitPath } from './content-path';

test('a file keeps its extension apart, a folder its closing slash', () => {
  expect(splitPath('자료/2026-12/남쪽 입면.jpg')).toEqual({
    dir: '자료/2026-12/',
    head: '남쪽 입면',
    tail: '.jpg',
    last: '남쪽 입면.jpg',
  });
  expect(splitPath('자료/2026-12/')).toEqual({
    dir: '자료/',
    head: '2026-12',
    tail: '/',
    last: '2026-12/',
  });
});

test('backslashes divide too, and a name without an extension has no tail', () => {
  expect(splitPath('D:\\자료\\현장 사진\\README')).toEqual({
    dir: 'D:\\자료\\현장 사진\\',
    head: 'README',
    tail: '',
    last: 'README',
  });
  expect(splitPath('.gitignore').tail).toBe('');
});

test('copying uses the clipboard, falls back to the old command, and says false when both fail', async () => {
  const { copyText } = await import('./content-path');
  const written: string[] = [];
  vi.stubGlobal('navigator', {
    clipboard: { writeText: async (t: string) => void written.push(t) },
  });
  expect(await copyText('자료/a.jpg')).toBe(true);
  expect(written).toEqual(['자료/a.jpg']);

  let appendedTo = '';
  const area = { style: {}, focus() {}, select() {}, parentNode: { removeChild() {} } };
  const fakeDoc = (copies: boolean) => ({
    activeElement: null,
    body: { append: () => (appendedTo = 'body') },
    createElement: () => area,
    execCommand: () => copies,
  });
  vi.stubGlobal('navigator', {
    clipboard: { writeText: async () => Promise.reject(new Error('no')) },
  });
  vi.stubGlobal('document', fakeDoc(true));
  expect(await copyText('자료/a.jpg')).toBe(true);
  expect(appendedTo).toBe('body');
  /* inside an open dialog the field goes into the dialog, since all outside it is inert */
  const dialog = { append: () => (appendedTo = 'dialog') };
  await copyText('자료/a.jpg', { closest: () => dialog } as unknown as Element);
  expect(appendedTo).toBe('dialog');
  vi.stubGlobal('document', fakeDoc(false));
  expect(await copyText('자료/a.jpg')).toBe(false);
  vi.unstubAllGlobals();
});
