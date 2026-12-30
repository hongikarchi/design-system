import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { packPreset } from '../../scripts/program/pack-preset.ts';
import { codeOf, linked, read, write } from './fixture.ts';
import { OFFICE } from './preset-fixture.ts';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-preset-'));
afterAll(() => fs.rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
const source = path.join(temp, 'source');
const packed = path.join(temp, 'packed');
const git = (folder: string, ...args: string[]): string =>
  execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8' }).trim();
function release(files: Record<string, string>, message: string): string {
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(source, file)), { recursive: true });
    fs.writeFileSync(path.join(source, file), text);
  }
  git(source, 'add', '-A');
  git(
    source,
    ...['-c', 'user.name=Somebody', '-c', 'user.email=somebody@example.com'],
    ...['commit', '-q', '-m', message],
  );
  return git(source, 'rev-parse', 'HEAD');
}

test('a packed preset tells what its versions held, and nothing of who made them or what else lay there', async () => {
  fs.mkdirSync(source);
  git(source, 'init', '-q', '-b', 'main');
  const file = 'src/tokens/ui/a.css';
  const original = ':root { --a: 0; }\n';
  const before = release({ [file]: original }, 'before the map');
  const map = { tokens: { 'src/tokens/ui': 'ui' }, components: { 'src/components/link': 'link' } };
  const old = ':root { --a: 1; }\n';
  const first = release(
    {
      'design-system.map.json': JSON.stringify(map),
      'src/tokens/ui/a.css': old,
      'src/components/link/Link.tsx': 'old part',
      'src/lib/catalog/catalog.json': '{}',
      'examples/somewhere/secret.html': 'of a project',
    },
    'first, at somewhere',
  );
  const last = release(
    { 'src/tokens/ui/a.css': ':root { --a: 2; }\n', 'src/components/link/Link.tsx': 'new part' },
    'last',
  );

  fs.mkdirSync(packed);
  expect(packPreset(source, packed)).toEqual({ version: last, versions: 3 });

  // as an installer lays it down: the files, and no folder that holds none
  const empty = fs
    .readdirSync(packed, { recursive: true, withFileTypes: true })
    .filter((one) => one.isDirectory())
    .map((one) => path.join(one.parentPath, one.name))
    .filter((folder) => !fs.readdirSync(folder).length);
  expect(empty).toEqual([]);

  // A project with a mapping of its own could take files before the preset had a map.
  const recorded = (commit: string, content: string, more: object = {}): string =>
    JSON.stringify({
      version: 1,
      source: { commit, ...more },
      map: { tokens: { [file]: 'ui/a.css' } },
      files: {
        [file]: { from: file, sha256: createHash('sha256').update(content).digest('hex') },
      },
    });
  const site = linked(
    {
      [file]: original,
      'design-system.map.json': JSON.stringify({ tokens: map.tokens }),
      'design-system.json': recorded(before, original),
    },
    { preset: packed },
  );
  expect(await site.call('list_presets')).toMatchObject([{ id: 'office', version: last }]);
  const known = { id: 'office', name: OFFICE, update: true, new_parts: [] };
  expect((await site.read('get_project')).preset).toEqual({ ...known, version: before });
  write(site.root, { 'design-system.json': recorded(first, old, { preset: 'another' }) });
  expect((await site.read('get_project')).preset).toMatchObject({ id: null, version: first });
  // what the first version held is still there to tell the project's own values by
  write(site.root, {
    [file]: old.replace('--a: 1;', '--a: 1; --mine: 3;'),
    'design-system.json': recorded(first, old),
  });
  expect((await site.read('get_project')).preset).toEqual({ ...known, version: first });
  await site.commit('update_design_system', { preset: 'office' });
  expect(read(site.root, file)).toMatch(/--a: 2;[^]*--mine: 3;/);
  expect(fs.readFileSync(path.join(packed, 'src/components/link/Link.tsx'), 'utf8')).toBe(
    'new part',
  );

  const everything = git(packed, 'cat-file', '--batch-all-objects', '--batch');
  for (const word of ['omebody', 'somewhere', 'of a project', 'old part', 'before the map'])
    expect(everything).not.toContain(word);
});

test('a program that cannot read what its preset held says so, and updates nothing', async () => {
  const map = { tokens: { 'src/tokens/tokens.css': 'tokens.css' } };
  release(
    {
      'design-system.map.json': JSON.stringify(map),
      'src/tokens/tokens.css': ':root { --a: 3; }\n',
    },
    'x',
  );
  const damaged = path.join(temp, 'damaged');
  fs.mkdirSync(damaged);
  packPreset(source, damaged);
  const site = linked({ 'tsconfig.json': '{}\n' }, { preset: damaged });
  const { commit, read: ask, preview, root } = site;
  await commit('create_design_system', { preset: 'office' });
  // the file that makes it a repository to git
  fs.rmSync(path.join(damaged, '.git', 'HEAD'));
  expect((await ask('get_project')).preset).toMatchObject({
    id: null,
    update: false,
    problem: { code: 'preset_unreadable', list: ['office'] },
  });
  expect(await codeOf(() => preview('update_design_system', { preset: 'office' }))).toBe(
    'preset_unreadable',
  );
  expect(fs.existsSync(path.join(root, 'design-system.json'))).toBe(true);
});
