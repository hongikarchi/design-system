import fs from 'node:fs';
import path from 'node:path';
import { expect, test, vi } from 'vitest';
import { git, linked, read, WEB, write, type Files } from './fixture.ts';

/* A project of some hundred files opens quickly (docs/SPEC.md, "Errors and limits"). A busy PC makes any time long, so
   what is counted is what the time goes into: programs started, and files read. */

const counts = vi.hoisted(() => ({ git: 0, reads: 0 }));
vi.mock('node:child_process', async (original) => {
  const real = await original<typeof import('node:child_process')>();
  const execFile = ((...given: Parameters<typeof real.execFile>) => {
    counts.git += 1;
    return real.execFile(...given);
  }) as typeof real.execFile;
  return { ...real, execFile };
});
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>();
  const readFile = ((...given: Parameters<typeof real.readFile>) => {
    counts.reads += 1;
    return real.readFile(...given);
  }) as typeof real.readFile;
  return { ...real, readFile };
});

const PARTS = 60;
const PAGES = 240;
const big = (): Files => {
  const names = Array.from({ length: PARTS }, (_, i) => `part-${i}`);
  return {
    ...WEB,
    'src/tokens/tokens.css': `:root {\n${Array.from({ length: 300 }, (_, i) => `  --space-${i}: ${i}px;`).join('\n')}\n}\n`,
    ...Object.fromEntries(
      names.flatMap((name, i) => [
        [
          `src/components/${name}/${name}.tsx`,
          `import './${name}.css';\nexport const P${i} = () => <i />;\n`,
        ],
        [`src/components/${name}/${name}.css`, `.a { gap: var(--space-${i}); }\n`],
      ]),
    ),
    ...Object.fromEntries(
      Array.from({ length: PAGES }, (_, i) => [
        `src/pages/page-${i}.tsx`,
        `import { P${i % PARTS} } from '@/components/part-${i % PARTS}/part-${i % PARTS}';\nexport const Page${i} = () => <P${i % PARTS} style={{ margin: ${i} }} />;\n`,
      ]),
    ),
  };
};
/** Lets a folder that was just written settle: a list made right after a change is not kept (listing.ts). */
const settle = (root: string): void => {
  const then = new Date(Date.now() - 60_000);
  for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true }))
    if (entry.isDirectory() && !entry.parentPath.includes('.git'))
      fs.utimesSync(path.join(entry.parentPath, entry.name), then, then);
  fs.utimesSync(root, then, then);
};

test('opening a large project reads each file once, and opening it again reads none', async () => {
  const { root, read: ask } = linked(big());
  settle(root);
  const open = () =>
    Promise.all([
      ask('get_project'),
      ask('list_values'),
      ask('list_parts'),
      ask('list_code_values'),
      ask('list_code_parts'),
    ]);
  const sync = vi.spyOn(fs, 'readFileSync');
  const files = PARTS * 2 + PAGES;
  const [first, , parts] = await open();
  expect(first.parts).toEqual({ total: PARTS + 2, used: PARTS + 2 });
  expect(parts.find((part) => part.id === 'part-0')!.used_by).toHaveLength(PAGES / PARTS);
  expect(counts.reads).toBeLessThan(files * 1.2);
  await open();

  counts.git = 0;
  counts.reads = 0;
  sync.mockClear();
  const started = performance.now();
  await open();
  expect(counts.git).toBe(0);
  expect(counts.reads).toBe(0);
  // the value file, the project list and what git says of the branch
  expect(sync.mock.calls.length).toBeLessThan(60);
  expect(performance.now() - started).toBeLessThan(10_000);
});

test('whatever is kept, an answer is what stands on disk', async () => {
  const { root, read: ask } = linked({ ...WEB, '.gitignore': 'out/\n' });
  fs.mkdirSync(path.join(root, 'empty/deeper'), { recursive: true });
  settle(root);
  const users = async (id: string) =>
    (await ask('list_parts')).find((part) => part.id === id)?.used_by;
  const CARD = `import '@/components/card/Card';\n`;
  expect(await users('card')).toEqual(['src/pages/Home.tsx']);
  expect(await users('card')).toEqual(['src/pages/Home.tsx']);

  // a file made in a folder that was empty, and in one that was not there
  write(root, { 'empty/deeper/a.ts': CARD });
  expect(await users('card')).toEqual(['empty/deeper/a.ts', 'src/pages/Home.tsx']);
  write(root, { 'new/b.ts': CARD });
  expect(await users('card')).toHaveLength(3);
  // the same length, right after
  write(root, { 'new/b.ts': CARD.replaceAll('card', 'none') });
  expect(await users('card')).toHaveLength(2);

  // what git ignores changes
  settle(root);
  await users('card');
  write(root, { '.gitignore': 'out/\nempty/\n' });
  expect(await users('card')).toEqual(['src/pages/Home.tsx']);

  // a file goes, and a part with it
  settle(root);
  await users('card');
  fs.rmSync(path.join(root, 'src/pages/Home.tsx'));
  expect(await users('card')).toEqual([]);
  write(root, { 'src/components/button/Button.css': '' });
  expect((await ask('list_parts')).find((part) => part.id === 'button')!.values).toEqual([]);

  // a commit brings a file into the code that git tracks
  const colours = async () => (await ask('list_code_values')).values.map((one) => one.value);
  write(root, { 'src/c.css': '.c { color: #123456; }\n' });
  expect(await colours()).not.toContain('#123456');
  git(root, 'add', 'src/c.css');
  expect(await colours()).toContain('#123456');
  expect(read(root, 'src/c.css')).toContain('#123456');
});

test('the branch and the commit are told as git tells them', async () => {
  const { root, program } = linked(WEB);
  const { branchOf, commitOf } = await import('../src/project/git.ts');
  const same = async (folder: string) => {
    expect(await commitOf(folder)).toBe(git(folder, 'rev-parse', 'HEAD').trim());
    return branchOf(folder);
  };
  expect(await same(root)).toBe('main');
  git(root, 'switch', '-q', '-c', 'a/b');
  expect(await same(root)).toBe('a/b');
  git(root, 'pack-refs', '--all');
  expect(await same(root)).toBe('a/b');
  const tree = root + '-tree';
  git(root, 'worktree', 'add', '-q', '-b', 'other', tree);
  expect(await same(tree)).toBe('other');
  git(root, 'switch', '-q', '--detach');
  expect(await same(root)).toBeNull();
  expect(program.projects.all()).toHaveLength(1);
});
