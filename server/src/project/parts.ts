import path from 'node:path';
import type { Part } from '../../../contracts/operations.ts';
import { withoutComments } from './css.ts';
import { readAhead, textFactOf } from './contents.ts';
import { filesUnder, isUnder, kindOf, READ } from './files.ts';
import { projectFiles } from './git.ts';
import { readImports, type ImportReader } from './imports.ts';
import { broughtLib, WEB_PLACES, type ProjectLayout } from './layout.ts';
import { refsOf } from './values.ts';

/* A project's parts (docs/SPEC.md, "Values and parts"). */

/** A part's files, before what they use and who uses them is known. */
export interface PartFiles {
  id: string;
  path: string;
  files: string[];
}

const stem = (file: string): string => path.posix.basename(file).replace(/\..*$/, '');
/** The name every list uses: a component by its folder, a part of `lib` with `lib/` before it. */
const idOf = (kind: 'components' | 'lib', folder: string): string =>
  kind === 'lib' ? `lib/${folder}` : folder;

/** The parts a map names under one kind: one per destination folder, with every file sent to it. */
function mappedParts(project: ProjectLayout, kind: 'components' | 'lib'): PartFiles[] {
  const parts = new Map<string, PartFiles>();
  const add = (folder: string, at: string, files: string[]): void => {
    const part = parts.get(folder) ?? { id: idOf(kind, folder), path: at, files: [] };
    part.files.push(...files);
    parts.set(folder, part);
  };
  for (const [from, to] of Object.entries(project.map?.[kind] ?? {})) {
    if (kindOf(project.root, from) === 'file') {
      // a file sent to the place itself is a part of its own name: name.ts and name.css are one
      const folder = path.posix.dirname(to === '.' ? path.posix.basename(from) : to);
      add(folder === '.' ? stem(to === '.' ? from : to) : folder, from, [from]);
      continue;
    }
    const files = filesUnder(project.root, from);
    if (to !== '.') {
      if (files.length) add(to, from, files);
      continue;
    }
    // a folder whose content is sent to the place itself: each folder in it is a part
    for (const file of files) {
      const [first, ...rest] = path.posix.relative(from, file).split('/');
      if (rest.length) add(first!, path.posix.join(from, first!), [file]);
      else add(stem(first!), file, [file]);
    }
  }
  // a folder sent into another part's folder is of that part
  for (const [folder, part] of parts) {
    const holder = [...parts.keys()].find((other) => other !== folder && isUnder(folder, other));
    if (!holder) continue;
    parts.get(holder)!.files.push(...part.files);
    parts.delete(folder);
  }
  return [...parts.values()];
}

function webParts({ root }: ProjectLayout): PartFiles[] {
  const components = new Map<string, string[]>();
  for (const file of filesUnder(root, WEB_PLACES.components)) {
    const [folder, ...rest] = file.slice(WEB_PLACES.components.length + 1).split('/');
    if (rest.length) components.set(folder!, [...(components.get(folder!) ?? []), file]);
  }
  return [
    ...[...components].map(([id, files]) => ({
      id,
      path: `${WEB_PLACES.components}/${id}`,
      files,
    })),
    ...broughtLib(root).map((folder) => ({
      id: idOf('lib', path.posix.basename(folder)),
      path: folder,
      files: filesUnder(root, folder),
    })),
  ].filter((part) => part.files.length);
}

/** The values a file of a part names with `var(--…)`. */
const valuesIn = (root: string, file: string): string[] =>
  (READ.test(file) &&
    textFactOf(root, file, 'values', (text) =>
      refsOf(/\.(css|scss|less)$/i.test(file) ? withoutComments(text) : text),
    )) ||
  [];

/** Every part of a project with its files only. */
export function partFiles(project: ProjectLayout): PartFiles[] {
  if (project.layout === 'mapped')
    return [...mappedParts(project, 'components'), ...mappedParts(project, 'lib')];
  return project.layout === 'web' ? webParts(project) : [];
}

/** Every part of a project, with the values each names and the files that import from it. */
export async function readParts(project: ProjectLayout): Promise<Part[]> {
  const { root } = project;
  const parts = partFiles(project);
  if (!parts.length) return [];
  const owner = new Map(parts.flatMap((part) => part.files.map((file) => [file, part.id])));
  const usedBy = new Map<string, Set<string>>(parts.map((part) => [part.id, new Set()]));
  const files = (await projectFiles(root)).filter((file) => READ.test(file));
  await readAhead(root, files);
  const reader: ImportReader = readImports(root, [...new Set([...files, ...owner.keys()])]);
  for (const file of files)
    for (const target of reader(file)) {
      const id = owner.get(target);
      if (id !== undefined && id !== owner.get(file)) usedBy.get(id)!.add(file);
    }
  return parts
    .map(({ id, path: at, files: own }) => ({
      id,
      path: at,
      files: [...new Set(own)].sort(),
      values: [...new Set(own.flatMap((file) => valuesIn(root, file)))].sort(),
      used_by: [...usedBy.get(id)!].sort(),
    }))
    .sort((a, b) => a.id.localeCompare(b.id, 'en'));
}
