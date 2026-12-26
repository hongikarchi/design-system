import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { packPreset } from '../../scripts/program/pack-preset.ts';
import { contentOfOld, valuesAt } from '../src/preset/history.ts';
import { codeOf, linked } from './fixture.ts';
import { BUILT_IN, presetOf, versionOf } from '../src/preset/presets.ts';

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

  const preset = { ...BUILT_IN[0]!, root: packed };
  expect(await versionOf(preset)).toBe(last);
  expect(await presetOf([preset], first)).toBe(preset);
  expect(await presetOf([preset], before)).toBe(preset);
  expect(await presetOf([preset], first, 'another')).toBeNull();
  // A project with a mapping of its own could take files before the preset had a map.
  const { program, read } = linked({
    [file]: original,
    'design-system.map.json': JSON.stringify({ tokens: map.tokens }),
    'design-system.json': JSON.stringify({
      version: 1,
      source: { commit: before },
      map: { tokens: { [file]: 'ui/a.css' } },
      files: {
        [file]: { from: file, sha256: createHash('sha256').update(original).digest('hex') },
      },
    }),
  });
  program.presets = [preset];
  expect((await read('get_project')).preset).toEqual({
    id: 'office',
    name: preset.name,
    version: before,
    update: true,
    new_parts: [],
  });
  expect((await valuesAt(preset, first))?.texts.get('src/tokens/ui/a.css')).toBe(old);
  const sha256 = createHash('sha256').update(old).digest('hex');
  expect(await contentOfOld(preset, first, { from: 'src/tokens/ui/a.css', sha256 })).toBe(old);
  expect(fs.readFileSync(path.join(packed, 'src/components/link/Link.tsx'), 'utf8')).toBe(
    'new part',
  );

  const everything = git(packed, 'cat-file', '--batch-all-objects', '--batch');
  for (const word of ['omebody', 'somewhere', 'of a project', 'old part', 'before the map'])
    expect(everything).not.toContain(word);
});

test('a program that cannot read what its preset held says so, and updates nothing', async () => {
  const { program, commit, read: ask, preview, root } = linked({ 'tsconfig.json': '{}\n' });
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
  program.presets = [{ ...BUILT_IN[0]!, root: damaged }];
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
