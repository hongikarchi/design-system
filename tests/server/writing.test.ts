import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { codeOf, git, linked, read, tempFolder, WEB, write } from './fixture.ts';

/* What every write keeps to, asked of the operations. What takes a clock or a write of any files at all to show is
   tested beside the code that writes (server/src/write/writes/tests.rs). */

const TOKENS = 'src/tokens/tokens.css';
const ONE = { changes: [{ name: '--space-8', value: '9px' }] };
const TWO = { changes: [{ name: '--space-8', value: '10px' }] };

/** The second step of a write, with a preview's id. */
const written = (site: ReturnType<typeof linked>, input: object, preview: string) =>
  site.call('update_value', { project: site.id, ...input, preview });

test('a preview writes nothing, and a write needs one: its own, and once', async () => {
  const site = linked(WEB);
  const { root, id, call, preview } = site;
  const update = (more: object) => call('update_value', { project: id, ...ONE, ...more });
  expect(await codeOf(() => update({}))).toBe('preview_required');
  expect(await codeOf(() => update({ dry_run: false }))).toBe('preview_required');
  expect(await codeOf(() => written(site, ONE, 'nothing'))).toBe('preview_unknown');
  const { preview: shown } = await preview('update_value', ONE);
  expect(git(root, 'status', '--porcelain')).toBe('');
  expect(await codeOf(() => written(site, TWO, shown))).toBe('preview_unknown');
  expect(git(root, 'status', '--porcelain')).toBe('');
  const again = await preview('update_value', ONE);
  await written(site, ONE, again.preview);
  expect(read(root, TOKENS)).toContain('--space-8: 9px;');
  expect(await codeOf(() => written(site, ONE, again.preview))).toBe('preview_unknown');
});

test('a file or a branch that changed after the preview is never written over', async () => {
  const site = linked(WEB);
  const { root, preview } = site;
  const mine = `${read(root, TOKENS)}/* by hand */\n`;
  const first = await preview('update_value', ONE);
  write(root, { [TOKENS]: mine });
  expect(await codeOf(() => written(site, ONE, first.preview))).toBe('preview_stale');
  expect(read(root, TOKENS)).toBe(mine);
  const second = await preview('update_value', ONE);
  git(root, 'switch', '-q', '-c', 'other');
  expect(await codeOf(() => written(site, ONE, second.preview))).toBe('preview_stale');
  expect(read(root, TOKENS)).toBe(mine);
});

test('of two previews of one file, written at the same moment, one is written', async () => {
  const site = linked(WEB);
  const one = await site.preview('update_value', ONE);
  const two = await site.preview('update_value', TWO);
  const codes = await Promise.all([
    codeOf(() => written(site, ONE, one.preview)),
    codeOf(() => written(site, TWO, two.preview)),
  ]);
  expect(codes.toSorted()).toEqual(['no error', 'preview_stale']);
  expect(read(site.root, TOKENS)).toContain(`--space-8: ${codes[0] === 'no error' ? 9 : 10}px;`);
});

test('nothing is written through a link out of the project', async () => {
  const { root, id, call, preview } = linked({ ...WEB, 'src/components/old/Old.tsx': '' });
  const away = tempFolder();
  write(away, { 'Old.tsx': '' });
  const old = path.join(root, 'src/components/old');
  const shown = await preview('delete_part', { part: 'old' });
  expect(shown.files.map((file) => file.path)).toEqual(['src/components/old/Old.tsx']);
  fs.rmSync(old, { recursive: true });
  fs.symlinkSync(away, old, 'junction');
  const input = { project: id, part: 'old', preview: shown.preview };
  expect(await codeOf(() => call('delete_part', input))).toBe('outside_project');
  expect(fs.readdirSync(away)).toEqual(['Old.tsx']);
});

test('a built link prevents a deletion preview while an unused mapped part can be deleted', async () => {
  const {
    root,
    read: ask,
    preview,
    commit,
  } = linked({
    'design-system.map.json': JSON.stringify({
      lib: { 'src/lib/deck': 'deck', 'src/lib/unused': 'unused' },
    }),
    'src/lib/deck/page.css': '',
    'src/lib/unused/old.css': '',
    'src/page/index.html': '<link rel="stylesheet" href="../built/src/lib/deck/page.css">',
  });
  expect(await ask('list_parts')).toMatchObject([
    { id: 'lib/deck', used_by: ['src/page/index.html'] },
    { id: 'lib/unused', used_by: [] },
  ]);
  await expect(preview('delete_part', { part: 'lib/deck' })).rejects.toMatchObject({
    code: 'in_use',
    list: ['src/page/index.html'],
  });
  await commit('delete_part', { part: 'lib/unused' });
  expect(fs.existsSync(path.join(root, 'src/lib/unused'))).toBe(false);
  expect(read(root, 'src/lib/deck/page.css')).toBe('');
});

test('a project is refused when its root is gone, and unknown input is told', async () => {
  const { root, id, call } = linked(WEB);
  const ask = (more: object) =>
    codeOf(() => call('update_value', { project: id, ...ONE, dry_run: true, ...more }));
  expect(await ask({ dryrun: true })).toBe('invalid_input');
  fs.renameSync(root, root + '-moved');
  expect(await ask({})).toBe('root_missing');
  await call('delete_project', { project: id });
  expect(await ask({})).toBe('project_not_found');
});

/** A command for git's shell that leaves a file behind and passes on what it is given. */
const marks = (marker: string): string => `echo ran >>'${marker.replaceAll('\\', '/')}'; cat`;
const config = (root: string, ...set: [string, string][]): void => {
  for (const [name, value] of set) git(root, 'config', name, value);
};

test.each<[string, (root: string, command: string) => void]>([
  ['clean', (root, command) => config(root, ['filter.mark.clean', command])],
  [
    'process',
    (root, command) =>
      config(root, ['filter.mark.process', command], ['filter.mark.required', 'true']),
  ],
  [
    'a name with other characters',
    (root, command) => {
      config(root, [`filter.a"b"*'c'.d.clean`, command]);
      write(root, { '.git/info/attributes': `*.css filter=a"b"*'c'.d\n` });
    },
  ],
  [
    'a name with an equals sign',
    (root, command) => {
      config(root, ['filter.a=b.clean', command]);
      write(root, { '.git/info/attributes': '*.css filter=a=b\n' });
    },
  ],
  [
    'settings in a file of their own',
    (root, command) => {
      git(root, 'config', '--file', path.join(root, '.git/more'), 'filter.mark.clean', command);
      config(root, ['include.path', 'more']);
    },
  ],
  ['fsmonitor', (root, command) => config(root, ['core.fsmonitor', command])],
])("what is not committed is told by git's own means: %s", async (_, set) => {
  const { root, preview } = linked({ ...WEB, '.gitattributes': '*.css filter=mark\n' });
  const marker = path.join(tempFolder(), 'marker');
  set(root, marks(marker));
  write(root, { [TOKENS]: (WEB[TOKENS] as string).replace('120ms', '130ms') });
  const shown = await preview('update_value', ONE);
  expect(shown.files[0]).toMatchObject({ path: TOKENS, uncommitted: true });
  expect(fs.existsSync(marker)).toBe(false);
});

test('a repository inside the project is not looked into, and a missing object not fetched', async () => {
  const { root, preview } = linked(WEB);
  const marker = path.join(tempFolder(), 'marker');
  const inside = path.join(root, 'inside');
  fs.mkdirSync(inside);
  git(inside, 'init', '-q');
  write(inside, { 'a.txt': 'one', '.gitattributes': '* filter=mark\n' });
  git(inside, 'add', '-A');
  git(inside, 'commit', '-q', '-m', 'start');
  git(root, 'add', 'inside');
  git(root, 'commit', '-q', '-m', 'inside');
  config(inside, ['filter.mark.clean', marks(marker)]);
  write(inside, { 'a.txt': 'two' });
  await preview('update_value', ONE);
  config(
    root,
    ['core.repositoryFormatVersion', '1'],
    ['extensions.partialClone', 'origin'],
    ['remote.origin.promisor', 'true'],
    ['remote.origin.url', tempFolder().replaceAll('\\', '/')],
    ['remote.origin.uploadpack', marks(marker)],
  );
  const tree = git(root, 'rev-parse', 'HEAD^{tree}').trim();
  fs.rmSync(path.join(root, '.git/objects', tree.slice(0, 2), tree.slice(2)), { force: true });
  await preview('update_value', ONE);
  expect(fs.existsSync(marker)).toBe(false);
});

test("git's own folder is known by its name on the disk", async () => {
  const { root, preview } = linked({ 'a.css': '' });
  const short = fs.existsSync(path.join(root, 'GIT~1'));
  for (const name of short ? ['GIT~1', 'git~1', '.GIT'] : ['.git']) {
    write(root, { 'design-system.map.json': JSON.stringify({ components: { [name]: 'old' } }) });
    expect(await codeOf(() => preview('delete_part', { part: 'old' }))).toBe('outside_project');
    expect(fs.existsSync(path.join(root, '.git', 'HEAD'))).toBe(true);
  }
});
