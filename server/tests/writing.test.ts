import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { z } from 'zod';
import {
  UNDO_FOR,
  type OperationName,
  type Preview,
  type ProgramEvent,
  type Written,
} from '../../contracts/operations.ts';
import { undoWrite } from '../src/operations/from-code.ts';
import { defineWrite, runOperation } from '../src/operations/registry.ts';
import { HELD_FOR } from '../src/write/writes.ts';
import {
  codeOf,
  git,
  linked,
  makeProgram,
  makeProject,
  read,
  tempFolder,
  WEB,
  write,
} from './fixture.ts';

/** A write that puts given texts into given files: what an operation is, at its smallest. */
const putAs = (name: OperationName) =>
  defineWrite({
    name,
    description: 'Writes files.',
    input: { files: z.record(z.string(), z.string().nullable()) },
    subject: (input) => Object.keys(input.files).join(', '),
    plan: (project, { files }) => ({
      changes: Object.entries(files).map(([file, after]) => ({ path: file, after })),
      places: project.layout().places,
    }),
  });
const put = putAs('create_value');

function setUp(files = WEB) {
  const root = makeProject(files);
  const { program, clock } = makeProgram();
  const { id } = program.projects.add('Site', root);
  const events: ProgramEvent[] = [];
  program.listen((event) => events.push(event));
  const call = (input: object, source: 'screen' | 'agent' = 'screen') =>
    runOperation(put, { program, source }, { project: id, ...input });
  const preview = (files: object) => call({ files, dry_run: true }) as Promise<Preview>;
  const commit = (files: object, id: string) => call({ files, preview: id }) as Promise<Written>;
  return { root, id, program, clock, events, call, preview, commit };
}
const A = 'src/tokens/a.css';
const B = 'src/tokens/b.css';

test('a preview shows the change and writes nothing; the write writes exactly it', async () => {
  const { root, id, program, events, preview, commit } = setUp();
  write(root, { [A]: 'old\n' });
  const files = { [A]: 'new\n', 'src/components/x/y/X.tsx': 'x' };
  const shown = await preview(files);
  expect(shown).toMatchObject({ branch: 'main', also: { values: [], parts: [] } });
  expect(shown.files[0]).toMatchObject({ path: A, change: 'changed', uncommitted: true });
  expect(shown.files[0]!.lines.filter((l) => l.kind !== 'gap')).toEqual([
    { kind: 'del', old: 1, text: 'old' },
    { kind: 'add', new: 1, text: 'new' },
  ]);
  expect(shown.files[1]).toMatchObject({ change: 'added' });
  expect(shown.files[1]).not.toHaveProperty('uncommitted');
  expect(read(root, A)).toBe('old\n');
  expect(fs.existsSync(path.join(root, 'src/components/x'))).toBe(false);

  expect(await commit(files, shown.preview)).toEqual({ files: Object.keys(files) });
  expect(read(root, A)).toBe('new\n');
  expect(read(root, 'src/components/x/y/X.tsx')).toBe('x');
  expect(git(root, 'status', '--porcelain', '-uall').trim().split('\n')).toHaveLength(2);
  expect(program.writes.activity()).toMatchObject([{ id: shown.preview, state: 'written' }]);
  expect(events.map((e) => [e.kind, e.project])).toEqual([
    ['previewed', id],
    ['written', id],
  ]);
});

test('a write is refused without a preview, with an unknown one, with other input, and twice', async () => {
  const { root, program, call, preview, commit } = setUp();
  const files = { [A]: 'a' };
  expect(await codeOf(() => call({ files }))).toBe('preview_required');
  expect(await codeOf(() => call({ files, dry_run: false }))).toBe('preview_required');
  expect(await codeOf(() => commit(files, 'nothing'))).toBe('preview_unknown');
  const shown = await preview(files);
  expect(await codeOf(() => commit({ [A]: 'b' }, shown.preview))).toBe('preview_unknown');
  expect(fs.existsSync(path.join(root, A))).toBe(false);
  await commit(files, shown.preview);
  expect(await codeOf(() => commit(files, shown.preview))).toBe('preview_unknown');
  const states = program.writes.activity().map((entry) => entry.state);
  expect(states.sort()).toEqual(['refused', 'refused', 'refused', 'refused', 'refused', 'written']);
});

test('a preview is held for 10 minutes; its diff stays in the activity', async () => {
  const { program, clock, preview, commit } = setUp();
  const { preview: id } = await preview({ [A]: 'a' });
  clock.now += HELD_FOR - 1;
  expect(program.writes.activity()[0]!.state).toBe('previewed');
  clock.now += 1;
  expect(await codeOf(() => commit({ [A]: 'a' }, id))).toBe('preview_unknown');
  expect(program.writes.activity().find((entry) => entry.id === id)).toMatchObject({
    state: 'expired',
    files: [{ path: A }],
  });
});

test('a write is undone for a day; then its files as they were are let go', async () => {
  const { root, id, program, clock } = setUp({ ...WEB, [A]: 'old' });
  const { writes } = program;
  const save = async (operation: Parameters<typeof runOperation>[0], input: object) => {
    const run = (step: object) =>
      runOperation(operation, { program, source: 'screen' }, { project: id, ...input, ...step });
    const { preview } = (await run({ dry_run: true })) as Preview;
    await run({ preview });
    return preview;
  };
  const change = () => save(putAs('create_values_from_code'), { files: { [A]: 'new' } });
  let last = await change();
  clock.now += UNDO_FOR - 1;
  expect(writes.undoable).toBe(1);
  expect(writes.before(id, last, A)?.toString()).toBe('old');
  await save(undoWrite, { write: last });
  expect(read(root, A)).toBe('old');

  last = await change();
  clock.now += UNDO_FOR;
  expect(await codeOf(() => save(undoWrite, { write: last }))).toBe('preview_unknown');
  expect(await codeOf(async () => writes.before(id, last, A))).toBe('preview_unknown');
  expect(writes.undoable).toBe(0);
  expect(read(root, A)).toBe('new');
});

test('a clock set back does not keep a write for longer than another day', async () => {
  const { id, program, clock } = setUp({ ...WEB, [A]: 'old' });
  const run = (step: object) =>
    runOperation(
      putAs('create_values_from_code'),
      { program, source: 'screen' },
      { project: id, files: { [A]: 'new' }, ...step },
    );
  const { preview } = (await run({ dry_run: true })) as Preview;
  await run({ preview });
  clock.now -= UNDO_FOR - 1;
  expect(program.writes.undoable).toBe(1);
  clock.now -= 1;
  expect(program.writes.undoable).toBe(0);
});

test('a write whose undo is under way at the end of the day is undone', async () => {
  const { root, id, program, clock } = setUp({ ...WEB, [A]: 'old' });
  const run = (operation: Parameters<typeof runOperation>[0], input: object) =>
    runOperation(operation, { program, source: 'screen' }, { project: id, ...input });
  const change = putAs('create_values_from_code');
  const files = { [A]: 'new' };
  const { preview: write } = (await run(change, { files, dry_run: true })) as Preview;
  await run(change, { files, preview: write });
  clock.now += UNDO_FOR - 1;
  const { preview } = (await run(undoWrite, { write, dry_run: true })) as Preview;
  clock.now += 1;
  expect(program.writes.undoable).toBe(0);
  await run(undoWrite, { write, preview });
  expect(read(root, A)).toBe('old');
});

test('a file that changed after the preview is never overwritten', async () => {
  const { root, preview, commit } = setUp({ ...WEB, [A]: 'a', [B]: 'b' });
  const files = { [A]: 'a2', [B]: 'b2', 'src/tokens/c.css': 'c2' };
  for (const touch of [
    () => write(root, { [B]: 'by hand' }),
    () => fs.rmSync(path.join(root, B)),
    () => write(root, { 'src/tokens/c.css': 'made meanwhile' }),
  ]) {
    const { preview: id } = await preview(files);
    touch();
    expect(await codeOf(() => commit(files, id))).toBe('preview_stale');
    expect(read(root, A)).toBe('a');
  }
  expect(read(root, 'src/tokens/c.css')).toBe('made meanwhile');
});

test('a preview made on another branch is stale', async () => {
  const { root, preview, commit } = setUp();
  const { preview: id } = await preview({ [A]: 'a' });
  git(root, 'switch', '-q', '-c', 'other');
  expect(await codeOf(() => commit({ [A]: 'a' }, id))).toBe('preview_stale');
  expect(fs.existsSync(path.join(root, A))).toBe(false);
});

test('of several previews of one file the first written leaves the others stale', async () => {
  const { program, preview, commit } = setUp();
  const one = await preview({ [A]: '1' });
  const two = await preview({ [A]: '2' });
  const apart = await preview({ [B]: '3' });
  // asked at the same moment: they run one at a time, and either may come first
  const results = await Promise.allSettled([
    commit({ [A]: '1' }, one.preview),
    commit({ [A]: '2' }, two.preview),
  ]);
  const lost = results.findIndex((result) => result.status === 'rejected');
  expect(results[1 - lost]!.status).toBe('fulfilled');
  expect((results[lost] as PromiseRejectedResult).reason.code).toBe('preview_stale');
  const { preview: stale } = [one, two][lost]!;
  expect(program.writes.activity().find((entry) => entry.id === stale)!.state).toBe('stale');
  await commit({ [B]: '3' }, apart.preview);
});

test.each([
  '../out.css',
  'src/tokens/../../../out.css',
  '/out.css',
  'C:/out.css',
  'C:out.css',
  '..\\out.css',
  'src/pages/Home.tsx',
  'src/tokens-other/a.css',
  '.git/config',
  '',
])('a path outside the places is refused at the preview: %j', async (file) => {
  const { preview } = setUp();
  expect(await codeOf(() => preview({ [file]: 'x' }))).toBe('outside_project');
});

test('a link out of the root is refused, also one put there after the preview', async () => {
  const { root, preview, commit } = setUp();
  const away = tempFolder();
  const link = (at: string) => fs.symlinkSync(away, path.join(root, at), 'junction');
  link('src/components/away');
  const through = { 'src/components/away/x.css': 'x' };
  expect(await codeOf(() => preview(through))).toBe('outside_project');

  const later = { 'src/components/later/x.css': 'x' };
  const { preview: id } = await preview(later);
  link('src/components/later');
  expect(await codeOf(() => commit(later, id))).toBe('outside_project');
  fs.symlinkSync(path.join(root, '.git'), path.join(root, 'src/components/git'), 'junction');
  expect(await codeOf(() => preview({ 'src/components/git/config': 'x' }))).toBe('outside_project');
  expect(fs.readdirSync(away)).toEqual([]);
});

test('a write changes all its files or none', async () => {
  const { root, program, preview, commit } = setUp({ ...WEB, [A]: 'a' });
  // the third one cannot take its place: a folder stands there
  const files = { [A]: 'a2', 'src/components/new/N.css': 'n', 'src/components/zz.css': 'z' };
  fs.mkdirSync(path.join(root, 'src/components/zz.css/held'), { recursive: true });
  const { preview: id } = await preview(files);
  expect(await codeOf(() => commit(files, id))).toBe('write_failed');
  expect(read(root, A)).toBe('a');
  expect(fs.existsSync(path.join(root, 'src/components/new'))).toBe(false);
  expect(git(root, 'status', '--porcelain').trim()).toBe('');
  expect(program.writes.activity()[0]!.state).toBe('refused');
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

test('a file is deleted, with the folder it leaves empty', async () => {
  const { root, preview, commit } = setUp();
  const files = {
    'src/components/card/Card.tsx': null,
    'src/components/button/Button.css': null,
  };
  const shown = await preview(files);
  expect(shown.files.map((f) => f.change)).toEqual(['deleted', 'deleted']);
  await commit(files, shown.preview);
  expect(fs.readdirSync(path.join(root, 'src/components'))).toEqual(['button']);
});

test('a project is refused when its root is gone, and unknown input is told', async () => {
  const { root, id, program, call } = setUp();
  expect(await codeOf(() => call({ files: {}, dryrun: true }))).toBe('invalid_input');
  fs.renameSync(root, root + '-moved');
  expect(await codeOf(() => call({ files: {}, dry_run: true }))).toBe('root_missing');
  program.projects.remove(id);
  expect(await codeOf(() => call({ files: {}, dry_run: true }))).toBe('project_not_found');
});

test('a change of many files names the new ones without their lines, and shows a changed one whole', async () => {
  const { root, preview, commit } = setUp({ ...WEB, [A]: 'a\n' });
  const many = Array.from({ length: 30 }, (_, i) => [`src/components/p${i}/P.css`, 'x\ny\n']);
  const files = { ...Object.fromEntries(many), [A]: 'b\n' } as Record<string, string>;
  const shown = await preview(files);
  expect(shown.files[0]).toMatchObject({ change: 'added', left_out: 2, lines: [] });
  expect(shown.files.at(-1)!.lines.filter((line) => line.kind === 'add')).toHaveLength(1);
  await commit(files, shown.preview);
  expect(read(root, 'src/components/p29/P.css')).toBe('x\ny\n');
});

const TOKENS = 'src/tokens/tokens.css';
const ONE = { changes: [{ name: '--space-8', value: '9px' }] };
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
