import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { git, linked, makeProject, read, WEB, write } from './fixture.ts';
import { PRESET } from './preset-fixture.ts';

/* What the server keeps of a project between two questions never shows in an answer. */

/** Lets a folder that was just written settle: a list made right after a change is not kept (server/src/project/listing.rs). */
const settle = (root: string): void => {
  const then = new Date(Date.now() - 60_000);
  for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true }))
    if (entry.isDirectory() && !entry.parentPath.includes('.git'))
      fs.utimesSync(path.join(entry.parentPath, entry.name), then, then);
  fs.utimesSync(root, then, then);
};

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
  const preset = makeProject(PRESET);
  const { root, call } = linked(WEB, { preset });
  const branches = async () => (await call('list_projects')).map((one) => one.branch);
  /** Of the folder the preset lies in: a project's commit is told nowhere. */
  const same = async () => {
    const head = git(preset, 'rev-parse', 'HEAD').trim();
    expect(await call('list_presets')).toMatchObject([{ version: head }]);
  };
  expect(await branches()).toEqual(['main']);
  await same();
  for (const folder of [root, preset]) git(folder, 'switch', '-q', '-c', 'a/b');
  git(preset, 'commit', '-q', '--allow-empty', '-m', 'next');
  expect(await branches()).toEqual(['a/b']);
  await same();
  for (const folder of [root, preset]) git(folder, 'pack-refs', '--all');
  expect(await branches()).toEqual(['a/b']);
  await same();
  const tree = root + '-tree';
  git(root, 'worktree', 'add', '-q', '-b', 'other', tree);
  await call('create_project', { path: tree });
  expect(await branches()).toEqual(['a/b', 'other']);
  for (const folder of [root, preset]) git(folder, 'switch', '-q', '--detach');
  expect(await branches()).toEqual([null, 'other']);
  await same();
});
