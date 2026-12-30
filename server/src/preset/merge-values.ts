import { readCss, withoutComments, type Declaration } from '../project/css.ts';
import { applyEdits, type Edit } from '../project/edit-css.ts';
import type { Found, ValueFile } from '../project/values.ts';
import { addRules } from './bring-values.ts';
import { key, plain } from './history.ts';

/** What a value file says besides its values: equal for two files that differ in values only. */
function besideValues(file: string, text: string): string {
  const { declarations } = readCss(text, file);
  const edits = declarations.map(({ start, end }): Edit => ({ start, end, text: '' }));
  let rest = withoutComments(applyEdits(text, edits)).replace(/\s+/g, ' ');
  for (let before = ''; before !== rest;) {
    before = rest;
    rest = rest.replace(/[^{};]*\{\s*;?\s*\}/g, '');
  }
  return rest.trim();
}

export interface Merged {
  text: string;
  /** The project's values that stay though the preset changed them too, each with what the preset has now. */
  kept: { name: string; mine: string; preset: string }[];
}

/** The preset's new text of a value file with the values the project gave another content put back in, or null when
    the project changed more of the file than values. `elsewhere` says whether a value the project added came from the
    preset, which now declares it itself. */
export function mergeValues(
  file: string,
  base: string,
  mine: string,
  next: string,
  elsewhere: (d: Declaration) => boolean,
): Merged | null {
  // the import of a look `update_look` brought, which the preset has now itself
  for (const [line] of mine.matchAll(/@import[^;]*;/g))
    if (!base.includes(line) && next.includes(line)) mine = mine.replace(line, '');
  // A deleted declaration can take its old comment with it. A new comment belongs to the project.
  for (const [comment] of mine.matchAll(/\/\*[\s\S]*?\*\//g))
    if (!base.includes(comment)) return null;
  if (besideValues(file, base) !== besideValues(file, mine)) return null;
  const was = new Map(readCss(base, file).declarations.map((d) => [key(d), plain(d.value)]));
  const now = new Map(readCss(next, file).declarations.map((d) => [key(d), d]));
  const edits = new Map<string, Edit>();
  const added = new Map<string, Found>();
  const kept: Merged['kept'] = [];
  for (const d of readCss(mine, file).declarations) {
    const before = was.get(key(d));
    if (before === plain(d.value) || (before === undefined && elsewhere(d))) continue;
    const there = now.get(key(d));
    if (!there) {
      added.set(key(d), { ...d, file });
      continue;
    }
    if (plain(there.value) === plain(d.value)) continue;
    edits.set(key(d), {
      start: there.valueStart,
      end: there.valueEnd,
      text: mine.slice(d.valueStart, d.valueEnd),
    });
    if (plain(there.value) !== before)
      kept.push({ name: d.name, mine: d.value, preset: there.value });
  }
  const text = applyEdits(next, [...edits.values()]);
  const target: ValueFile = { file, text, sheet: readCss(text, file) };
  const merged = addRules(target, () => mine, [...added.values()]);
  return merged.left.length ? null : { text: merged.text, kept };
}
