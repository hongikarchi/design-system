import fs from 'node:fs';
import path from 'node:path';
import { refuse } from '../errors.ts';
import { isUnder, readJson, staysInside } from './files.ts';
import { topFolder } from './git.ts';
import type { LinkedProject } from './project-list.ts';

/** Whether two paths are the same folder on disk, however each is written. */
export function sameFolder(a: string, b: string): boolean {
  const real = (at: string): string => {
    try {
      return fs.realpathSync.native(at);
    } catch {
      return path.resolve(at);
    }
  };
  return path.relative(real(a), real(b)) === ''; // compares without case on Windows
}

/** The web parts a repository's structure.json names, as folders from its top; null without the file. */
function webParts(top: string): string[] {
  const parts = readJson(top, 'structure.json')?.parts;
  if (!Array.isArray(parts)) return [];
  return (parts as { root?: unknown; template?: unknown }[])
    .filter((part) => part?.template === 'web')
    .map((part) => path.posix.normalize(String(part.root ?? '.')).replace(/\/$/, ''))
    .filter(staysInside);
}

/** The root a given folder stands for, and the project's name (docs/SPEC.md, "Projects"). */
export async function rootOf(
  given: string,
  part?: string,
): Promise<{ root: string; name: string }> {
  if (!path.isAbsolute(given))
    throw refuse('not_a_repository', `"${given}" is not the whole path of a folder.`);
  if (!fs.statSync(given, { throwIfNoEntry: false })?.isDirectory())
    throw refuse('not_a_repository', `There is no folder at ${given}.`);
  const folder = fs.realpathSync(given);
  const top = await topFolder(folder);
  if (!top) throw refuse('not_a_repository', `${given} is not inside a git working folder.`);
  let root = folder;
  if (sameFolder(folder, top)) {
    const parts = webParts(folder);
    const asked = part === undefined ? undefined : path.posix.normalize(part).replace(/\/$/, '');
    const chosen = asked === undefined && parts.length === 1 ? parts[0] : asked;
    if (chosen === undefined ? parts.length > 1 : !parts.includes(chosen))
      throw refuse(
        'part_required',
        parts.length
          ? `The repository has several web parts; say which with \`part\`: ${parts.join(', ')}.`
          : `The repository has no web part "${part}": leave \`part\` out.`,
        parts,
      );
    if (chosen !== undefined) root = path.join(folder, chosen);
    if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory())
      throw refuse('not_a_repository', `structure.json names ${chosen}, which is not there.`);
    root = fs.realpathSync(root);
  }
  const within = path
    .relative(fs.realpathSync.native(top), fs.realpathSync.native(root))
    .replaceAll('\\', '/');
  const repository = path.basename(top);
  return { root, name: within ? `${repository}/${within}` : repository };
}

/** Refuses a root that is linked already. */
export function checkNotLinked(projects: LinkedProject[], root: string): void {
  const linked = projects.find((project) => sameFolder(project.root, root));
  if (linked)
    throw refuse('already_linked', `This folder is linked already, as ${linked.name}.`, [
      linked.id,
    ]);
}

/** The fonts of a project: a folder per family, or a font file lying loose. */
export function fontsOf(places: string[], files: string[]): { name: string; path: string }[] {
  const fonts = new Map<string, string>();
  for (const file of files) {
    const place = places.find((one) => isUnder(file, one));
    if (place === undefined || !/\.(woff2?|ttf|otf)$/i.test(file)) continue;
    const [first, ...rest] = file === place ? [] : path.posix.relative(place, file).split('/');
    const at = rest.length ? path.posix.join(place, first!) : file;
    fonts.set(at, path.posix.basename(at).replace(/\.(woff2?|ttf|otf)$/i, ''));
  }
  return [...fonts].map(([at, name]) => ({ name, path: at }));
}
