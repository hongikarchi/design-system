// The preset as the packed program brings it: a git repository with the files its map names, checked out, and for every
// earlier version what an update asks of it (server/src/preset/history.ts): the map and the value files of that time.
// Each version is a tree under refs/versions/<commit>. The commits themselves stay behind: they name people and their
// addresses, and what else was worked on. server/src/project/git.ts reads both kinds of repository.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const MAP = 'design-system.map.json';
/** Read too, though the map does not name it: the catalogue the screens draw from. */
const CATALOG = 'src/lib/catalog/catalog.json';
const NOBODY = { name: 'Design System', email: 'design-system@localhost' };
type DesignMap = Record<string, Record<string, string>>;

function dropEmpty(folder: string): void {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true }))
    if (entry.isDirectory()) dropEmpty(path.join(folder, entry.name));
  if (!fs.readdirSync(folder).length) fs.rmdirSync(folder);
}

/** Packs the preset that lies at the top of `source`, at the commit checked out there, into the empty folder `folder`. */
export function packPreset(source: string, folder: string): { version: string; versions: number } {
  const big = { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, windowsHide: true } as const;
  const from = (args: string[], input?: string): string =>
    execFileSync('git', ['-C', source, ...args], { ...big, input }).trim();
  const version = from(['rev-parse', 'HEAD']);
  if (from(['rev-parse', '--is-shallow-repository']) === 'true')
    throw new Error('the history is cut short: an older version of the preset could not be read');

  execFileSync('git', ['init', '--quiet', '--initial-branch=main', '--template=', folder], big);
  const git = path.join(folder, '.git');
  const env = {
    ...process.env,
    GIT_INDEX_FILE: path.resolve(git, 'packing-index'),
    GIT_ALTERNATE_OBJECT_DIRECTORIES: path.resolve(
      source,
      from(['rev-parse', '--git-path', 'objects']),
    ),
    GIT_AUTHOR_NAME: NOBODY.name,
    GIT_AUTHOR_EMAIL: NOBODY.email,
    GIT_COMMITTER_NAME: NOBODY.name,
    GIT_COMMITTER_EMAIL: NOBODY.email,
    GIT_AUTHOR_DATE: from(['show', '-s', '--format=%cI', version]),
    GIT_COMMITTER_DATE: from(['show', '-s', '--format=%cI', version]),
  };
  const to = (args: string[], input?: string): string =>
    execFileSync('git', ['-C', folder, ...args], { ...big, env, input }).trim();
  for (const [name, value] of [
    ['core.hideDotFiles', 'false'],
    ['core.autocrlf', 'false'],
    ['core.logAllRefUpdates', 'false'],
    ['gc.auto', '0'],
  ])
    to(['config', name!, value!]);

  /** The tree that holds these files of a commit and nothing else. */
  const treeOf = (commit: string, paths: string[], wanted: (file: string) => boolean): string => {
    const files = from(['ls-tree', '-r', '-z', commit, '--', ...paths])
      .split('\0')
      .filter((line) => line && wanted(line.slice(line.indexOf('\t') + 1)));
    to(['read-tree', '--empty']);
    to(['update-index', '-z', '--index-info'], files.map((line) => line + '\0').join(''));
    return to(['write-tree']);
  };
  /** The objects of these names (`<commit>:<path>`), null where there is none. */
  const objects = (names: string[]): (string | null)[] =>
    from(['cat-file', '--batch-check=%(objectname)'], names.join('\n') + '\n')
      .split('\n')
      .map((line) => (/^[\da-f]{40,64}$/.test(line) ? line : null));

  // what each version had, told apart by the map and by what lies at the places of values it names
  const commits = from(['rev-list', version]).split('\n');
  const maps = objects(commits.map((commit) => `${commit}:${MAP}`));
  const valuesOf = new Map<string, string[]>();
  for (const map of new Set(maps))
    if (map)
      valuesOf.set(
        map,
        Object.keys((JSON.parse(from(['cat-file', 'blob', map])) as DesignMap).tokens ?? {}),
      );
  // Projects could select files before the first map. Keep those commit ids with an empty tree.
  const held = commits.map((commit, i) => {
    const map = maps[i];
    return { commit, map, values: map ? valuesOf.get(map)! : [] };
  });
  const places = objects(
    held.flatMap(({ commit, values }) => values.map((one) => `${commit}:${one}`)),
  );
  const trees = new Map<string, string>();
  let at = 0;
  const refs = held.map(({ commit, map, values }) => {
    const key = [map, ...places.slice(at, (at += values.length))].join(' ');
    if (!trees.has(key))
      trees.set(
        key,
        treeOf(commit, [MAP, ...values], (file) => file === MAP || file.endsWith('.css')),
      );
    return `create refs/versions/${commit} ${trees.get(key)}\n`;
  });

  const map = JSON.parse(from(['show', `${version}:${MAP}`])) as DesignMap;
  const named = Object.values(map).flatMap((entries) => Object.keys(entries));
  const now = treeOf(version, [MAP, CATALOG, ...named], () => true);
  const commit = to(['commit-tree', now, '-m', 'The preset of the packed program']);

  const packs = path.join(git, 'objects', 'pack');
  fs.mkdirSync(packs, { recursive: true });
  const all = to([
    'rev-list',
    '--objects',
    '--no-object-names',
    commit,
    ...new Set(trees.values()),
  ]);
  to(['pack-objects', '--quiet', path.join(path.resolve(packs), 'pack')], all + '\n');
  to(['prune-packed', '--quiet']);
  to(['update-ref', '--stdin'], refs.join('') + `create refs/heads/main ${commit}\n`);
  to(['pack-refs', '--all']);
  fs.writeFileSync(path.join(git, 'design-system-version'), version + '\n');
  fs.rmSync(env.GIT_INDEX_FILE, { force: true });
  // An installer leaves empty folders out, and without `refs` git sees no repository: one ref stays a file of its own.
  // What is empty goes here already, so that what follows looks at the preset as it is installed.
  fs.mkdirSync(path.join(git, 'refs', 'heads'), { recursive: true });
  fs.writeFileSync(path.join(git, 'refs', 'heads', 'main'), commit + '\n');
  dropEmpty(git);

  // from here on as the program finds it, without this repository's objects at hand
  const alone = (...args: string[]): string =>
    execFileSync('git', ['-C', folder, ...args], big).trim();
  alone('checkout', '--quiet', '--force', 'main');
  alone('fsck', '--full', '--strict');
  // git looks further up when it sees no repository here
  if (path.resolve(folder, alone('rev-parse', '--git-dir')) !== path.resolve(git))
    throw new Error('git does not see the packed preset as a repository');
  if (alone('status', '--porcelain'))
    throw new Error('the packed preset is not as its commit has it');
  // git keeps its packs read-only, and an update could then not replace them
  for (const entry of fs.readdirSync(git, { recursive: true, withFileTypes: true }))
    if (entry.isFile()) fs.chmodSync(path.join(entry.parentPath, entry.name), 0o644);
  return { version, versions: refs.length };
}
