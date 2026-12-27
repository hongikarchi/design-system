import { isUtf8 } from 'node:buffer';
import fs from 'node:fs';
import path from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { factOf, readAhead } from '../project/contents.ts';
import { withoutPacked } from './packed.ts';
import { loadParser } from './script.ts';

export const PAGE = /\.html?$/i;
export const SCRIPT = /\.[cm]?[jt]sx?$/i;
/** A text longer than this, without the pictures and fonts packed into it, is named and not read (docs/SPEC.md,
    "Errors and limits"). */
const LARGEST = 1024 * 1024;
/** A file larger than this is not even opened, whatever it holds. */
const LARGEST_FILE = 32 * LARGEST;

/** The text of a file in whatever encoding it is. Colours, sizes and names are ASCII, so a page in an older Korean
    encoding reads right where it matters, and its lines count the same. */
function looseText(bytes: Buffer): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.toString('utf16le');
  if (bytes.includes(0)) return null;
  const marked = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  return bytes.toString(marked || isUtf8(bytes) ? 'utf8' : 'latin1');
}

/** Works something out of each file's text, without what is packed into it, and gives it to `take`; `whole: false` says
    that not all of it was understood. It is worked out once for as long as a file stays the same; `name` tells it from
    what others work out. Gives back the files that were not read whole: too large, not text, or not understood. A file
    gone from disk, or a link, is passed over. */
export async function readCode<T>(
  root: string,
  files: string[],
  name: string,
  work: (file: string, text: string) => { found: T; whole: boolean },
  take: (file: string, found: T) => void,
): Promise<string[]> {
  const skipped: string[] = [];
  const small = files.filter((file) => {
    const stat = fs.lstatSync(path.join(root, file), { throwIfNoEntry: false });
    if (stat?.isFile() && stat.size > LARGEST_FILE) skipped.push(file);
    return stat?.isFile() && stat.size <= LARGEST_FILE;
  });
  await Promise.all([loadParser(), readAhead(root, small)]);
  let since = performance.now();
  for (const file of small) {
    const read = factOf(root, file, name, (bytes) => {
      const whole = looseText(bytes);
      const text = whole === null ? null : withoutPacked(whole);
      if (text === null || text.length > LARGEST) return { found: null, whole: false };
      return work(file, text);
    });
    if (read?.found) take(file, read.found);
    if (read && !read.whole) skipped.push(file);
    // a large project takes a while the first time: what else is asked of the program is answered in between
    if (performance.now() - since > 30) {
      await setImmediate();
      since = performance.now();
    }
  }
  return skipped.sort();
}
