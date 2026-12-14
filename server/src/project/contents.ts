import fs from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { textOf } from './files.ts';
import { stampOf } from './listing.ts';

/* What the files of the projects hold, read once and kept as long as the file on disk is the same: its time, its size
   and its place are looked at each time it is asked for, so that nothing stale is ever answered. What is worked out of
   one file alone (its imports, its literals) is kept with it. For reading only: a write reads the disk itself. */

interface Kept {
  stamp: string;
  bytes: Buffer;
  /** What was worked out of it, by name. */
  facts: Map<string, unknown>;
}

const kept = new Map<string, Kept>();
let size = 0;
/** Past this the file asked for longest ago goes first. */
const LARGEST = 96 * 1024 * 1024;

function keep(file: string, stamp: string, bytes: Buffer): Kept {
  size += bytes.length - (kept.get(file)?.bytes.length ?? 0);
  const one = { stamp, bytes, facts: new Map<string, unknown>() };
  kept.delete(file);
  kept.set(file, one);
  for (const [oldest, { bytes: gone }] of kept) {
    if (size <= LARGEST || oldest === file) break;
    kept.delete(oldest);
    size -= gone.length;
  }
  return one;
}

/** The file as it is now, or null when there is none. */
function current(root: string, file: string): Kept | null {
  const at = path.join(root, file);
  const stamp = stampOf(at);
  const one = kept.get(at);
  if (stamp && one?.stamp === stamp) return one;
  try {
    return stamp ? keep(at, stamp, fs.readFileSync(at)) : null;
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes((error as NodeJS.ErrnoException).code ?? ''))
      return null;
    throw error;
  }
}

/** The bytes of a file; null when there is none. Not to be changed by who gets them. */
export const contentOf = (root: string, file: string): Buffer | null =>
  current(root, file)?.bytes ?? null;

/** What `work` makes of a file's bytes, worked out once for as long as the file stays the same; null when there is no
    file. `name` tells one fact of a file from another. */
export function factOf<T>(
  root: string,
  file: string,
  name: string,
  work: (bytes: Buffer) => T,
): T | null {
  const one = current(root, file);
  if (!one) return null;
  if (!one.facts.has(name)) one.facts.set(name, work(one.bytes));
  return one.facts.get(name) as T;
}
/** As `factOf`, of a file's text; null too when it is not text. */
export const textFactOf = <T>(
  root: string,
  file: string,
  name: string,
  work: (text: string) => T,
): T | null =>
  factOf(root, file, name, (bytes) => {
    const text = textOf(bytes);
    return text === null ? null : work(text);
  });

/** The files being read now, each with the stamp it is read at. */
const reading = new Map<string, { stamp: string; done: Promise<void> }>();

/** Reads many files at once, those that are not kept as they are now: one after the other takes several times as long.
    A file another call is reading already is waited for. One that is gone or cannot be read is passed over; who asks
    for it later is told. */
export async function readAhead(root: string, files: string[]): Promise<void> {
  const waiting = files
    .map((file) => path.join(root, file))
    .map((at) => ({ at, stamp: stampOf(at) }))
    .filter(({ at, stamp }) => stamp && kept.get(at)?.stamp !== stamp);
  const read = async (at: string, stamp: string): Promise<void> => {
    const bytes = await readFile(at).catch(() => null);
    if (bytes && kept.get(at)?.stamp !== stamp) keep(at, stamp, bytes);
  };
  const reader = async (): Promise<void> => {
    for (let next = waiting.pop(); next; next = waiting.pop()) {
      const { at, stamp } = next;
      if (kept.get(at)?.stamp === stamp) continue;
      let one = reading.get(at);
      if (one?.stamp !== stamp) {
        one = { stamp, done: read(at, stamp) };
        reading.set(at, one);
      }
      await one.done;
      if (reading.get(at) === one) reading.delete(at);
    }
  };
  await Promise.all(Array.from({ length: 16 }, reader));
}
