import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { refuse } from '../errors.ts';
import { staysInside } from './files.ts';
import { keepListing, keptListing, type Listing } from './listing.ts';
import { checkedOut, commitAt, gitFolder } from './repository.ts';

/* Git is only read here: the program does not create branches, commit or push (docs/SPEC.md, "Writing"). */

/** The environment without git's own variables: a program started from a git hook would else answer for that repository.
    An object that is not on this PC is not fetched. */
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name))),
  GIT_NO_LAZY_FETCH: '1',
  GIT_ALLOW_PROTOCOL: 'none',
};

/** What every question to git begins with. No optional locks: a read must not disturb the person's own git. And a read
    is git's own work alone, without hooks and a file monitor. */
const READING = [
  ...['--no-optional-locks', '--no-pager'],
  ...['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null'],
];

/** A git that has not answered by then never will: it waits for something nobody gives it. */
const LONGEST = 30_000;

const noGit = (): Error =>
  refuse('git_missing', 'Git is not on this PC, or not where programs are looked for.');

/** What git prints, or null when it fails. */
function git(folder: string, ...args: string[]): Promise<string | null> {
  return new Promise((done, failed) => {
    execFile(
      'git',
      [...READING, '-C', folder, ...args],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env, windowsHide: true, timeout: LONGEST },
      (error, out) => {
        if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') failed(noGit());
        else done(error ? null : out);
      },
    );
  });
}

/** The top folder of the repository that holds a folder, or null outside a repository's working folder. */
export const topFolder = async (folder: string): Promise<string | null> =>
  (await git(folder, 'rev-parse', '--show-toplevel'))?.trim() || null;

/** Where the repository keeps the name of the checked-out branch, or null outside a repository. */
export const headFile = (folder: string): string | null => {
  const git = gitFolder(folder);
  return git && path.join(git, 'HEAD');
};

/** The checked-out branch, or null when a commit is checked out instead. */
export async function branchOf(folder: string): Promise<string | null> {
  const branch = checkedOut(folder);
  if (branch !== undefined) return branch;
  return (await git(folder, 'symbolic-ref', '--quiet', '--short', 'HEAD'))?.trim() || null;
}

/** The commit a folder's repository is at, or null without one. */
export const commitOf = async (folder: string): Promise<string | null> =>
  commitAt(folder) ?? ((await git(folder, 'rev-parse', '--verify', 'HEAD'))?.trim() || null);

/** The version a preset packed with the program is at, or null for any other folder. Such a preset is a repository
    without the commits it was made from: what each held lies there as `refs/versions/<commit>`
    (scripts/program/pack-preset.ts). */
export function packedVersion(folder: string): string | null {
  try {
    return fs.readFileSync(path.join(folder, '.git', 'design-system-version'), 'utf8').trim();
  } catch {
    return null;
  }
}
const nameOf = (folder: string, commit: string): string =>
  packedVersion(folder) ? `refs/versions/${commit}` : commit;

/** A file as a commit has it, its path from the folder; null when the commit or the file is not there. */
export const contentAt = (folder: string, commit: string, file: string): Promise<Buffer | null> =>
  new Promise((done) => {
    if (!/^[\da-f]{7,64}$/i.test(commit)) return done(null);
    execFile(
      'git',
      [...READING, '-C', folder, 'show', `${nameOf(folder, commit)}:./${file}`],
      { encoding: 'buffer', maxBuffer: 256 * 1024 * 1024, env, windowsHide: true },
      (error, out) => done(error ? null : out),
    );
  });

/** The files a commit has at or below these paths, from the folder. */
export async function filesAt(folder: string, commit: string, paths: string[]): Promise<string[]> {
  if (!paths.length || !/^[\da-f]{7,64}$/i.test(commit)) return [];
  const out = await git(
    folder,
    'ls-tree',
    '-r',
    '-z',
    '--name-only',
    nameOf(folder, commit),
    '--',
    ...paths,
  );
  return (out ?? '').split('\0').filter(Boolean);
}

/** Whether the folder's repository has a commit. */
export const hasCommit = async (folder: string, commit: string): Promise<boolean> =>
  /^[\da-f]{7,64}$/i.test(commit) &&
  (await git(folder, 'cat-file', '-t', nameOf(folder, commit)))?.trim() ===
    (packedVersion(folder) ? 'tree' : 'commit');

/** Whether a file git lists is one below the folder. A name may hold `:` and `\` where they part nothing. */
const liesBelow = (file: string): boolean =>
  staysInside(file) ||
  (process.platform !== 'win32' && staysInside(file.replaceAll(/[:\\]/g, '_')));

/** The files of the project under its root, from it: those git tracks and those it would (not the ignored ones), or
    with `tracked` the first only. A file may be listed and gone from disk. */
export async function projectFiles(root: string, { tracked = false } = {}): Promise<string[]> {
  const listing = keptListing(root) ?? (await list(root));
  return [...(tracked ? listing.tracked : listing.all)];
}
async function list(root: string): Promise<Listing> {
  const asked = Date.now();
  // each file after a letter that says whether git tracks it (`?`: it does not)
  const kinds = ['--cached', '--others', '--exclude-standard'];
  const out = await git(root, 'ls-files', '-z', '-t', ...kinds);
  // an empty list would say that nothing uses a part, and let it be deleted
  if (out === null) throw new Error(`git did not list the files of ${root}`);
  const lines = out.split('\0').filter((line) => liesBelow(line.slice(2)));
  const names = (some: string[]): string[] =>
    [...new Set(some.map((line) => line.slice(2)))].sort();
  const tracked = names(lines.filter((line) => !line.startsWith('?')));
  const listing = { all: names(lines), tracked };
  keepListing(root, listing, asked);
  return listing;
}

/** How git is told to compare the files as they lie on the disk: its settings with every filter they name left empty.
    Null when a filter has a name that cannot be handed over. `settings` are the names of all that git reads. */
function unfiltered(settings: string): string[] | null {
  const named = settings.split('\0').filter((setting) => setting.startsWith('filter.'));
  const names = new Set(
    named.map((setting) => setting.slice(7, Math.max(7, setting.lastIndexOf('.')))),
  );
  // git takes what stands before the first `=` for the whole name
  if ([...names].some((name) => /[=\p{Cc}\uFFFD]/u.test(name))) return null;
  return [...names].flatMap((name) =>
    ['clean=', 'process=', 'required=false'].flatMap((off) => ['-c', `filter.${name}.${off}`]),
  );
}

/** Which of the files have changes not yet committed (a new file is one). */
export async function uncommitted(root: string, files: string[]): Promise<Set<string>> {
  if (!files.length) return new Set();
  const [settings, prefix] = await Promise.all([
    git(root, 'config', '--list', '--name-only', '-z'),
    git(root, 'rev-parse', '--show-prefix'),
  ]);
  if (settings === null) return new Set();
  const asked = unfiltered(settings);
  if (!asked) return new Set(files); // not known, so not promised
  const status = await git(
    root,
    ...asked,
    '--literal-pathspecs',
    ...['status', '--porcelain', '-z', '--no-renames', '--untracked-files=all'],
    '--ignore-submodules=all', // a repository inside this one has files and settings of its own
    // a few files are looked up by name; a command line has no room for hundreds
    ...(files.length <= 50 ? ['--', ...files] : []),
  );
  // the paths are from the repository's top folder, whatever folder git was asked in
  const base = (prefix ?? '').trim();
  const changed = new Set(
    (status ?? '')
      .split('\0')
      .filter((line) => line.slice(3).startsWith(base))
      .map((line) => line.slice(3 + base.length)),
  );
  return new Set(files.filter((file) => changed.has(file)));
}
