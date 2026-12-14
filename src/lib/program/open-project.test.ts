import { expect, test } from 'vitest';
import {
  addDiff,
  addPart,
  changesWith,
  deleteDiff,
  deletePart,
  partOf,
  partsOf,
  valueOf,
  valuesDiff,
  writeValues,
} from './open-project';

test('an item is brought by its own component, else by the system it belongs to', () => {
  expect(partOf({ id: 'link' }, '링크')).toEqual({
    id: 'link',
    ko: '링크',
    whole: false,
    path: 'src/components/link',
  });
  expect(partOf({ id: 'x', system: 'drawing' }, 'x')).toMatchObject({
    id: 'lib/drawing',
    whole: true,
  });
  expect(partOf({ id: 'x', system: 'layout', template: 'cover' }, 'x').id).toBe('lib/templates');
});

test('a part is added and deleted in one project only, and one in use stays', () => {
  const link = partOf({ id: 'link' }, '링크');
  addPart('a', link);
  expect(partsOf('a').has('link')).toBe(true);
  expect(partsOf('b').has('link')).toBe(false);
  expect(deletePart('a', 'link')).toBe(true);
  expect(deletePart('a', 'button')).toBe(false);
  expect(partsOf('a').has('button')).toBe(true);
});

test('what changes with a value is followed through references to the end', () => {
  const also = changesWith('a', ['--color-accent']);
  expect(also.values).toContain('--color-accent-subtle');
  expect(also.values).not.toContain('--color-accent');
  expect(also.parts.length).toBeGreaterThan(0);
});

test('the collected values make one change of the file, in its order, from what was last written', () => {
  const edits = { '--space-4': '20px', '--color-accent': '#112233', '--not-declared': '1px' };
  const [file, ...rest] = valuesDiff('c', edits);
  expect(rest).toEqual([]);
  expect(file!.lines.filter((l) => l.kind === 'add').map((l) => l.text)).toEqual([
    '  --color-accent: #112233;',
    '  --space-4: 20px;',
  ]);
  writeValues('c', { '--color-accent': '#112233' });
  expect(valueOf('c', '--color-accent')!.value).toBe('#112233');
  expect(valuesDiff('c', { '--color-accent': '#445566' })[0]!.lines[1]!.text).toContain('#112233');
  expect(valueOf('b', '--color-accent')!.value).not.toBe('#112233');
});

test('deleting a part takes away the lines adding it wrote', () => {
  const link = partOf({ id: 'link' }, '링크');
  const added = addDiff(link)[0]!.lines.filter((l) => l.kind === 'add').length;
  const gone = deleteDiff(link)[0]!.lines;
  expect(gone.filter((l) => l.kind === 'del').length).toBe(added);
  expect(gone.some((l) => l.kind === 'add')).toBe(false);
});
