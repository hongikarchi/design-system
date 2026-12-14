import { createHash } from 'node:crypto';
import path from 'node:path';
import type { MapEntries } from '../../../contracts/operations.ts';
import { readCss, type Declaration } from '../project/css.ts';
import { textOf } from '../project/files.ts';
import { contentAt, filesAt } from '../project/git.ts';
import { checkMap, MAP_FILE } from '../project/layout.ts';
import type { PresetFolder } from './presets.ts';

/* What a preset held at the version a project took (docs/SPEC.md, "A newer version of a preset"). It tells a value the
   project changed from one the preset changed since. Read from the history of the preset's repository, or from what the
   packed program brings of it; without either nothing is known, and everything in doubt stays the project's. */

export interface Old {
  /** The value files, by path from the preset's root. */
  texts: Map<string, string>;
  /** Every declaration of theirs: `key(name, selector)` and its value, `plain`. */
  values: Map<string, string>;
  names: Set<string>;
}

export const key = (d: Pick<Declaration, 'name' | 'selector'>): string =>
  `${d.name}\n${d.selector}`;
/** A value as written, whatever lines it was put on. */
export const plain = (value: string): string => value.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');

/** The value files of a preset at a commit of its repository, and what they declared; null when the commit is not there. */
export async function valuesAt(preset: PresetFolder, commit: string): Promise<Old | null> {
  const json = await contentAt(preset.root, commit, MAP_FILE);
  if (!json) return null;
  let map: MapEntries;
  try {
    map = checkMap(JSON.parse(json.toString('utf8')) as Record<string, unknown>, Error);
  } catch {
    return null;
  }
  const files = await filesAt(preset.root, commit, Object.keys(map.tokens));
  const texts = new Map<string, string>();
  for (const file of files.filter((one) => path.posix.extname(one) === '.css')) {
    const bytes = await contentAt(preset.root, commit, file);
    const text = bytes && textOf(bytes);
    if (text) texts.set(file, text);
  }
  const values = new Map<string, string>();
  const names = new Set<string>();
  for (const [file, text] of texts)
    for (const d of readCss(text, file).declarations) {
      values.set(key(d), plain(d.value));
      names.add(d.name);
    }
  return { texts, values, names };
}

/** The text of a file as the project took it, or null when the history does not have it as the record says. */
export async function contentOfOld(
  preset: PresetFolder,
  commit: string,
  { from, sha256 }: { from: string; sha256: string },
): Promise<string | null> {
  const bytes = await contentAt(preset.root, commit, from);
  if (!bytes || createHash('sha256').update(bytes).digest('hex') !== sha256) return null;
  return textOf(bytes);
}
