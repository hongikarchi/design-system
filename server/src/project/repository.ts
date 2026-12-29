import fs from 'node:fs';
import path from 'node:path';
import { staysInside } from './files.ts';

/* What a repository says of itself in files that are quick to read: git itself is a program to start, which takes a
   tenth of a second and more each time. What the files do not say plainly is null, and git is asked (git.ts). */

/** The folder git keeps a working folder's state in, or null outside a repository. A worktree's `.git` is a file that
    names it. */
export function gitFolder(folder: string): string | null {
  for (let at = path.resolve(folder); ; at = path.dirname(at)) {
    const here = path.join(at, '.git');
    const stat = fs.statSync(here, { throwIfNoEntry: false });
    const named = stat?.isFile() ? /^gitdir:\s*(.+)/.exec(textAt(here) ?? '')?.[1]?.trim() : here;
    const found = stat && named && path.resolve(at, named);
    if (found && fs.existsSync(path.join(found, 'HEAD'))) return found;
    if (path.dirname(at) === at) return null;
  }
}

/** The text of one of git's files, or null. */
function textAt(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

const refOf = (folder: string): string | null =>
  /^ref:\s*(\S+)/.exec(textAt(path.join(folder, 'HEAD')) ?? '')?.[1] ?? null;

/** What is checked out: a branch, a commit instead of one (null), or not told here (undefined). */
export function checkedOut(folder: string): string | null | undefined {
  const git = gitFolder(folder);
  if (!git) return undefined;
  if (/^[\da-f]{40,64}\s*$/.test(textAt(path.join(git, 'HEAD')) ?? '')) return null;
  const ref = refOf(git);
  // another way of keeping branches leaves a name here that is none
  if (!ref?.startsWith('refs/heads/') || ref === 'refs/heads/.invalid') return undefined;
  return ref.slice('refs/heads/'.length);
}

/** The commit that is checked out, or undefined when it is not told here. */
export function commitAt(folder: string): string | undefined {
  const git = gitFolder(folder);
  if (!git) return undefined;
  const commit = (text: string | null | undefined): string | undefined =>
    /^([\da-f]{40,64})\s*$/.exec(text ?? '')?.[1];
  const ref = refOf(git);
  if (!ref) return commit(textAt(path.join(git, 'HEAD')));
  if (!staysInside(ref)) return undefined; // no name of a branch
  // a worktree shares its branches with the repository it belongs to
  const shared = path.resolve(git, textAt(path.join(git, 'commondir'))?.trim() ?? '.');
  return (
    commit(textAt(path.join(shared, ref))) ??
    textAt(path.join(shared, 'packed-refs'))
      ?.split('\n')
      .find((line) => line.endsWith(' ' + ref))
      ?.split(' ')[0]
  );
}
