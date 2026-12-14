import { execFile } from 'node:child_process';

/* Git is only read here: the program does not create branches, commit or push (docs/SPEC.md, "Writing"). */

/** The environment without git's own variables: a program started from a git hook would else answer for that repository. */
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)),
);

/** What git prints, or null when it fails. No optional locks: a read must not disturb the person's own git. */
function git(folder: string, ...args: string[]): Promise<string | null> {
  return new Promise((done) => {
    execFile(
      'git',
      ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', folder, ...args],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env, windowsHide: true },
      (error, out) => done(error ? null : out),
    );
  });
}

/** The top folder of the repository that holds a folder, or null outside a repository's working folder. */
export const topFolder = async (folder: string): Promise<string | null> =>
  (await git(folder, 'rev-parse', '--show-toplevel'))?.trim() || null;

/** Where the repository keeps the name of the checked-out branch: in a worktree that is not `.git/HEAD`. */
export const headFile = async (folder: string): Promise<string | null> =>
  (await git(folder, 'rev-parse', '--path-format=absolute', '--git-path', 'HEAD'))?.trim() || null;

/** The checked-out branch, or null when a commit is checked out instead. */
export const branchOf = async (folder: string): Promise<string | null> =>
  (await git(folder, 'symbolic-ref', '--quiet', '--short', 'HEAD'))?.trim() || null;

/** The commit a folder's repository is at, or null without one. */
export const commitOf = async (folder: string): Promise<string | null> =>
  (await git(folder, 'rev-parse', '--verify', 'HEAD'))?.trim() || null;

/** The files of the project under its root, from it: those git tracks and those it would (not the ignored ones), or
    with `tracked` the first only. A file may be listed and gone from disk. */
export async function projectFiles(root: string, { tracked = false } = {}): Promise<string[]> {
  const which = tracked ? [] : ['--others', '--exclude-standard'];
  const out = await git(root, 'ls-files', '-z', '--cached', ...which);
  return [...new Set((out ?? '').split('\0').filter(Boolean))].sort();
}

/** Which of the files have changes not yet committed (a new file is one). */
export async function uncommitted(root: string, files: string[]): Promise<Set<string>> {
  if (!files.length) return new Set();
  const [status, prefix] = await Promise.all([
    git(root, 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all'),
    git(root, 'rev-parse', '--show-prefix'),
  ]);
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
