import fs from 'node:fs';
import path from 'node:path';
import { gitFolder } from './repository.ts';

/* The list of a project's files, asked of git once and kept as long as nothing that could change it has: git's own
   index, every folder (a folder's time changes when something in it is made, renamed or deleted), and the files that
   say what git ignores. Looking at those takes milliseconds; starting git takes a tenth of a second and more. */

export interface Listing {
  /** The files git tracks, and those it would. */
  all: string[];
  tracked: string[];
}
interface Kept {
  listing: Listing;
  /** What the list rests on, each with its time and size. */
  rests: Map<string, string>;
}

const kept = new Map<string, Kept>();
/** The projects whose lists are kept, the last asked for last. */
const PROJECTS = 12;
/** More empty folders than this are not followed: the list is then asked for every time. */
const EMPTY_FOLDERS = 500;
/** A folder that changed this shortly before the list was made may have changed again while it was: not kept. */
const SETTLED = 2000;
const NEVER_LISTED = new Set(['.git', 'node_modules', 'dist']);

export const stampOf = (file: string): string => {
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  return stat ? `${stat.mtimeMs}:${stat.ctimeMs}:${stat.size}:${stat.ino}` : '';
};

/** The kept list, if it still holds. */
export function keptListing(root: string): Listing | null {
  const one = kept.get(root);
  if (!one) return null;
  kept.delete(root);
  for (const [file, stamp] of one.rests) if (stampOf(file) !== stamp) return null;
  kept.set(root, one);
  return one.listing;
}

/** Keeps a list that git was asked for at `asked`, when it can be told later whether it still holds. */
export function keepListing(root: string, listing: Listing, asked: number): void {
  const git = gitFolder(root);
  if (!git) return;
  const folders = new Set(['']);
  for (const file of listing.all)
    for (
      let at = path.posix.dirname(file);
      at !== '.' && !folders.has(at);
      at = path.posix.dirname(at)
    )
      folders.add(at);
  // a folder nothing is listed of: empty, or ignored. A file made in it later has to be noticed too
  let followed = 0;
  for (const folder of folders) {
    let inside: fs.Dirent[];
    try {
      inside = fs.readdirSync(path.join(root, folder), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of inside) {
      const at = path.posix.join(folder, entry.name);
      if (!entry.isDirectory() || NEVER_LISTED.has(entry.name) || folders.has(at)) continue;
      if ((followed += 1) > EMPTY_FOLDERS) return;
      folders.add(at);
    }
  }
  const rests = [...folders].map((folder) => path.join(root, folder));
  const settled = rests.every(
    (folder) => (fs.statSync(folder, { throwIfNoEntry: false })?.mtimeMs ?? 0) < asked - SETTLED,
  );
  if (!settled) return;
  const shared = path.join(git, 'info', 'exclude');
  rests.push(path.join(git, 'index'), shared);
  rests.push(
    ...listing.all.filter((f) => /(^|\/)\.gitignore$/.test(f)).map((f) => path.join(root, f)),
  );
  for (let at = root; ; at = path.dirname(at)) {
    rests.push(path.join(at, '.gitignore'));
    if (fs.existsSync(path.join(at, '.git')) || path.dirname(at) === at) break;
  }
  kept.set(root, { listing, rests: new Map(rests.map((file) => [file, stampOf(file)])) });
  if (kept.size > PROJECTS) kept.delete(kept.keys().next().value!);
}
