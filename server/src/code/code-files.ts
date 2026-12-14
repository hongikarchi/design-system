import fs from 'node:fs';
import path from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { readBytes } from '../project/files.ts';

/** Files larger than this are named, not read (docs/SPEC.md, "Errors and limits"). */
const LARGEST = 1024 * 1024;

/** The text of a file in whatever encoding it is. Colours, sizes and names are ASCII, so a page in an older Korean
    encoding reads right where it matters, and its lines count the same. */
function looseText(bytes: Buffer): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.toString('utf16le');
  if (bytes.includes(0)) return null;
  const text = bytes.toString('utf8');
  return text.includes('�') ? bytes.toString('latin1') : text;
}

/** Reads each file and gives its text to `read`, which says whether it understood all of it. Gives back the files that
    were not read whole: too large, not text, or not understood. A file gone from disk, or a link, is passed over. */
export async function readCode(
  root: string,
  files: string[],
  read: (file: string, text: string) => boolean,
): Promise<string[]> {
  const skipped: string[] = [];
  for (const file of files) {
    const stat = fs.lstatSync(path.join(root, file), { throwIfNoEntry: false });
    if (!stat?.isFile()) continue;
    const bytes = stat.size > LARGEST ? null : readBytes(root, file);
    const text = bytes && looseText(bytes);
    if (text === null || !read(file, text)) skipped.push(file);
    // a large project takes seconds: what else is asked of the program is answered in between
    await setImmediate();
  }
  return skipped;
}
