import fs from 'node:fs';
import path from 'node:path';
import { expect, test, vi } from 'vitest';
import type { ProgramEvent } from '../../contracts/operations.ts';
import { codeOf, git, linked, makeProject, read, tempFolder, WEB, write } from './fixture.ts';

const under = (folder: string, files: Record<string, string | Buffer>) =>
  Object.fromEntries(Object.entries(files).map(([file, text]) => [`${folder}/${file}`, text]));
const twoParts = {
  ...under('web', WEB),
  ...under('admin', WEB),
  'structure.json': JSON.stringify({
    parts: [
      { root: 'web', template: 'web' },
      { root: 'admin', template: 'web' },
      { root: 'server', language: 'typescript' },
    ],
  }),
};

test('links a folder: a repository, its one web part, or the one that is named', async () => {
  const { call, program } = linked(WEB);
  const link = (folder: string, part?: string) => call('create_project', { path: folder, part });

  const plain = makeProject(WEB);
  expect(await link(plain)).toMatchObject({
    name: 'site',
    id: 'site-2',
    root: plain,
    layout: 'web',
  });
  expect(await codeOf(() => link(plain))).toBe('already_linked');

  const two = makeProject(twoParts);
  await expect(link(two)).rejects.toMatchObject({ code: 'part_required', list: ['web', 'admin'] });
  expect(await codeOf(() => link(two, 'server'))).toBe('part_required');
  expect(await link(two, 'admin')).toMatchObject({
    name: 'site/admin',
    root: path.join(two, 'admin'),
    branch: 'main',
  });
  expect(await link(path.join(two, 'web'))).toMatchObject({ root: path.join(two, 'web') });
  expect(await codeOf(() => link(path.join(two, 'web') + path.sep))).toBe('already_linked');

  expect(await codeOf(() => link(tempFolder()))).toBe('not_a_repository');
  expect(await codeOf(() => link(path.join(two, 'none')))).toBe('not_a_repository');
  expect(await codeOf(() => link('web'))).toBe('not_a_repository');
  expect(program.projects.all()).toHaveLength(4);
});

test('a write in one part leaves the rest of the repository alone', async () => {
  const { call } = linked(WEB);
  const root = makeProject(twoParts);
  write(root, { 'admin/src/tokens/tokens.css': WEB['src/tokens/tokens.css'] + '\n' });
  const { id } = await call('create_project', { path: root, part: 'web' });
  const input = { project: id, changes: [{ name: '--space-8', value: '9px' }] };
  const shown = (await call('update_value', { ...input, dry_run: true })) as unknown as {
    preview: string;
    files: { uncommitted?: boolean }[];
  };
  expect(shown.files[0]!.uncommitted).toBeUndefined();
  git(root, 'checkout', '-q', '.');
  await call('update_value', { ...input, preview: shown.preview });
  expect(git(root, 'status', '--porcelain').trim()).toBe('M web/src/tokens/tokens.css');
});

test('a project at a glance, and unlinked without a change in its folder', async () => {
  const {
    id,
    root,
    call,
    read: ask,
  } = linked({
    ...WEB,
    'public/fonts/inter/Inter.woff2': Buffer.from([0, 1]),
    'public/fonts/inter/OFL.txt': '',
    'public/fonts/Mono.ttf': Buffer.from([0, 2]),
    'design-system.json': '{"version": 1, "source": {"commit": "abc"}, "map": {}, "files": {}}',
  });
  expect(await ask('get_project')).toMatchObject({
    id,
    layout: 'web',
    value_files: ['src/tokens/tokens.css'],
    values: { color: 3, type: 2, space: 2, radius: 0, line: 0, other: 1 },
    parts: { total: 2, used: 2 },
    fonts: [
      { name: 'Mono', path: 'public/fonts/Mono.ttf' },
      { name: 'inter', path: 'public/fonts/inter' },
    ],
    preset: {
      version: 'abc',
      problem: { code: 'preset_version_unknown', list: ['abc'] },
    },
    map: null,
  });
  expect(await ask('delete_project')).toBeNull();
  expect(await call('list_projects')).toEqual([]);
  expect(git(root, 'status', '--porcelain')).toBe('');
});

test('a missing root and an unreadable map stay in the list', async () => {
  const { root, call, read: ask } = linked(WEB);
  write(root, { 'design-system.map.json': '{' });
  expect(await call('list_projects')).toMatchObject([
    { missing: false, layout: 'none', problem: { code: 'unreadable_file' } },
  ]);
  fs.renameSync(root, root + '-moved');
  expect(await call('list_projects')).toMatchObject([{ missing: true, branch: null }]);
  expect(await codeOf(() => ask('get_project'))).toBe('root_missing');
});

test('a map is written after its preview, also over one that does not parse', async () => {
  const {
    root,
    commit,
    preview,
    read: ask,
  } = linked({
    'design-system.map.json': '{',
    'css/values.css': ':root { --color-a: red; }\n',
    'kit/nav.ts': '',
  });
  const map = { tokens: { 'css/values.css': 'values.css' }, components: { kit: 'nav' } };
  await commit('update_project_map', { map });
  expect(JSON.parse(read(root, 'design-system.map.json'))).toEqual(map);
  expect(await ask('get_project')).toMatchObject({ layout: 'mapped', parts: { total: 1 } });
  for (const bad of [{ tokens: { '../x.css': '.' } }, { tokens: { none: '.' } }, { other: {} }])
    expect(await codeOf(() => preview('update_project_map', { map: bad }))).toBe('invalid_input');
});

test('a part goes with its files and its records, unless something uses it', async () => {
  const record = (files: string[], components: object) =>
    JSON.stringify({
      version: 1,
      source: { commit: 'abc' },
      map: { tokens: { 't.css': '.' }, components },
      files: Object.fromEntries(files.map((file) => [file, { from: file, sha256: '0' }])),
    });
  const old = { 'ui/old': 'old', 'ui/button': 'button' };
  const { root, commit, preview } = linked({
    ...WEB,
    '.gitignore': '*.local\n',
    'src/components/old/Old.tsx': '',
    'src/components/old/Old.css': '',
    'design-system.json': record(['src/components/old/Old.tsx', 'src/tokens/tokens.css'], old),
  });
  write(root, { 'src/components/old/notes.local': '' });
  await expect(preview('delete_part', { part: 'button' })).rejects.toMatchObject({
    code: 'in_use',
    list: ['src/components/card/Card.tsx'],
  });
  expect(await codeOf(() => preview('delete_part', { part: 'none' }))).toBe('part_not_found');
  const done = await commit('delete_part', { part: 'old' });
  expect(done.notes).toMatchObject([
    { code: 'not_in_git', list: ['src/components/old/notes.local'] },
  ]);
  expect(fs.existsSync(path.join(root, 'src/components/old'))).toBe(false);
  expect(JSON.parse(read(root, 'design-system.json'))).toEqual(
    JSON.parse(record(['src/tokens/tokens.css'], { 'ui/button': 'button' })),
  );
});

test('a part of a mapped project leaves the map too', async () => {
  const { root, commit } = linked({
    'design-system.map.json': JSON.stringify({
      tokens: { 'a.css': 'a.css' },
      components: { 'ui/x.ts': 'x/x.ts', 'ui/x.css': 'x/x.css', 'ui/y': 'y' },
    }),
    'a.css': ':root { --a: 1px }',
    'ui/x.ts': '',
    'ui/x.css': '',
    'ui/y/y.ts': '',
  });
  await commit('delete_part', { part: 'x' });
  expect(JSON.parse(read(root, 'design-system.map.json'))).toEqual({
    tokens: { 'a.css': 'a.css' },
    components: { 'ui/y': 'y' },
  });
});

test('a file changed right after its project was linked is told too', async () => {
  const { call, program } = linked(WEB);
  const events: ProgramEvent[] = [];
  const stop = program.listen((event) => events.push(event));
  // past the first look, so the next one is most of a second away
  await new Promise((done) => setTimeout(done, 200));
  const root = makeProject(WEB);
  const { id } = await call('create_project', { path: root });
  const css = 'src/tokens/tokens.css';
  write(root, { [css]: read(root, css).replace('120ms', '200ms') });
  const outside = { kind: 'changed', project: id, source: 'outside', names: ['--motion-fast'] };
  await vi.waitFor(() => expect(events).toContainEqual(outside), 8000);
  stop();
});

test('another folder linked under the id of one just unlinked is no change', async () => {
  const { call, program } = linked(WEB);
  const events: ProgramEvent[] = [];
  const stop = program.listen((event) => events.push(event));
  const folder = (time: string): string => {
    const root = path.join(tempFolder(), 'same-name');
    fs.renameSync(makeProject(WEB), root);
    const css = 'src/tokens/tokens.css';
    write(root, { [css]: read(root, css).replace('120ms', time) });
    return root;
  };
  const { id } = await call('create_project', { path: folder('120ms') });
  const second = folder('200ms');
  await call('delete_project', { project: id });
  expect(await call('create_project', { path: second })).toMatchObject({ id });
  // past the next look, which is at most a second away
  await new Promise((done) => setTimeout(done, 1500));
  expect(events.filter((e) => e.kind === 'changed' && e.source === 'outside')).toEqual([]);
  stop();
});

test('a change from anywhere is told, with what changed and who did it', async () => {
  const { root, id, program, commit } = linked(WEB);
  const events: ProgramEvent[] = [];
  const changed = () => events.filter((event) => event.kind === 'changed');
  const stop = program.listen((event) => events.push(event));
  // the first look is the one the others are compared with
  await new Promise((done) => setTimeout(done, 1500));
  expect(changed()).toEqual([]);
  // SPEC's 2 seconds, with room for a PC that is busy with other checks
  const next = async (act: () => unknown) => {
    const before = changed().length;
    await act();
    await vi.waitFor(() => expect(changed().length).toBeGreaterThan(before), 8000);
    return changed().at(-1);
  };
  const css = 'src/tokens/tokens.css';
  const outside = { kind: 'changed', project: id, source: 'outside' };
  const edit = () => write(root, { [css]: read(root, css).replace('120ms', '200ms') });
  expect(await next(edit)).toEqual({ ...outside, names: ['--motion-fast'] });
  expect(await next(() => write(root, { 'src/components/new/New.tsx': '' }))).toEqual({
    ...outside,
    names: ['new'],
  });
  expect(await next(() => git(root, 'switch', '-q', '-c', 'other'))).toEqual({
    ...outside,
    names: [],
  });
  const own = () => commit('update_value', { changes: [{ name: '--color-focus', value: 'red' }] });
  expect(await next(own)).toMatchObject({
    source: 'agent',
    names: ['--color-focus', '--color-veil'],
  });
  expect(await next(() => fs.renameSync(root, root + '-moved'))).toMatchObject(outside);
  expect(await next(() => fs.renameSync(root + '-moved', root))).toMatchObject(outside);
  stop();
});
