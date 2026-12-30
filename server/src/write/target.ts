import fs from 'node:fs';
import path from 'node:path';
import { refuse } from '../errors.ts';
import { isUnder, posix, staysInside } from '../project/files.ts';
import { MAP_FILE, RECORD_FILE } from '../project/layout.ts';

const outside = (file: string, why: string): Error =>
  refuse('outside_project', `${file} is not written: ${why}.`, [file]);

interface Real {
  whole: string;
  /** The same with its names as the disk has them: Windows knows a folder by a short name too. */
  onDisk: string;
}

/** Where a path really leads: the links on the way followed, of a file that is not there yet those of the folders
    that are. A link that leads nowhere is not followed, so it is refused. */
function realPath(at: string): Real | null {
  const missing: string[] = [];
  for (let here = at; ; here = path.dirname(here)) {
    if (fs.lstatSync(here, { throwIfNoEntry: false }))
      try {
        return {
          whole: path.join(fs.realpathSync(here), ...missing),
          onDisk: path.join(fs.realpathSync.native(here), ...missing),
        };
      } catch {
        return null;
      }
    missing.unshift(path.basename(here));
    if (path.dirname(here) === here) return null;
  }
}

/** The files on disk that a change of `files` writes. Refuses a path that leaves the project's root, by `..`, by a drive
    or by a link, one in git's own folder, and one outside the places the project's layout names. Asked at the
    preview and again right before the write. */
export function targetsOf(root: string, places: string[], files: string[]): string[] {
  const realRoot = realPath(root);
  return files.map((file) => targetOf(root, realRoot, places, file));
}
function targetOf(root: string, realRoot: Real | null, places: string[], file: string): string {
  if (!staysInside(file)) throw outside(file, "it is not a path inside the project's root");
  const name = path.posix.normalize(posix(file));
  if (name !== MAP_FILE && name !== RECORD_FILE && !places.some((place) => isUnder(name, place)))
    throw outside(file, "it is not one of the places the project's layout names");
  const real = realPath(path.join(root, name));
  if (!realRoot || !real) throw outside(file, 'a link on its way leads nowhere');
  // path.relative compares as the system does: without case on Windows
  const within = path.relative(realRoot.whole, real.whole);
  if (!within || path.isAbsolute(within) || within.split(path.sep)[0] === '..')
    throw outside(file, "a link on its way leads out of the project's root");
  const named = path.relative(realRoot.onDisk, real.onDisk);
  if (named.split(path.sep).some((part) => part.toLowerCase() === '.git'))
    throw outside(file, "it lies in git's own folder");
  return real.whole;
}
