import { structuredPatch } from 'diff';
import type { DiffFile, DiffLine } from '../../../contracts/operations.ts';
import { textOf } from '../project/files.ts';

/** The start of a text, at most so long, and never cut between the two units of one code point: an emoji is two of the
    units a length counts. */
export const startOf = (text: string, limit: number): string =>
  text.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');

/** One file's change as the screens and the agents show it: the changed lines with three kept ones around them. */
export function diffOf(file: string, before: Buffer | null, after: Buffer | null): DiffFile {
  const change = before === null ? 'added' : after === null ? 'deleted' : 'changed';
  const old = before === null ? '' : textOf(before);
  const now = after === null ? '' : textOf(after);
  if (old === null || now === null) return { path: file, change, binary: true, lines: [] };
  const lines: DiffLine[] = [];
  for (const hunk of structuredPatch(file, file, old, now, '', '', { context: 3 }).hunks) {
    lines.push({
      kind: 'gap',
      text: `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`,
    });
    let from = hunk.oldStart;
    let to = hunk.newStart;
    for (const line of hunk.lines) {
      const text = line.slice(1).replace(/\r$/, '');
      if (line[0] === '-') lines.push({ kind: 'del', old: from++, text });
      else if (line[0] === '+') lines.push({ kind: 'add', new: to++, text });
      else if (line[0] === ' ') lines.push({ kind: 'same', old: from++, new: to++, text });
      else lines.push({ kind: 'gap', text: line }); // "\ No newline at end of file"
    }
  }
  return { path: file, change, lines };
}
