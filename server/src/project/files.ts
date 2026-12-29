import fs from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { refuse } from '../errors.ts';

/** A path of the project in the form every list uses: from the root, with `/`. */
export const posix = (file: string): string => file.replaceAll('\\', '/');

/** Whether a path stays inside the folder it is taken from: no drive, no leading `/`, no `..`. */
export function staysInside(file: string): boolean {
  return (
    file !== '' &&
    !file.includes('\0') &&
    !file.includes(':') && // a drive letter, or a Windows alternate data stream
    !/^[\\/]/.test(file) &&
    !file.split(/[\\/]/).includes('..')
  );
}

/** A path as the disk tells it from another: Windows and macOS do so without case. */
export const asOnDisk = (file: string): string =>
  ['win32', 'darwin'].includes(process.platform) ? file.toLowerCase() : file;

/** Null for an error that says there is no such file (a folder is not a file); any other is thrown again. */
function noFile(error: unknown): null {
  if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes((error as NodeJS.ErrnoException).code ?? ''))
    return null;
  throw error;
}
/** The bytes of a file of the project, or null when there is none. */
export function readBytes(root: string, file: string): Buffer | null {
  try {
    return fs.readFileSync(path.join(root, file));
  } catch (error) {
    return noFile(error);
  }
}

/** How many files are open at once, over everything the program is asked meanwhile. One after the other, a virus scan
    makes each wait for the one before; a system allows a program only so many (256 on a Mac). */
const AT_ONCE = 8;
let open = 0;
const waiting: (() => void)[] = [];
/** Reads a whole file when its turn comes. */
export async function readInTurn(at: string): Promise<Buffer> {
  if (open < AT_ONCE) open += 1;
  else await new Promise<void>((go) => waiting.push(go));
  try {
    return await readFile(at);
  } finally {
    const next = waiting.shift();
    if (next) next();
    else open -= 1;
  }
}
/** As `readBytes`, of many files. */
export async function readMany(root: string, files: string[]): Promise<Map<string, Buffer | null>> {
  const read = [...new Set(files)].map(
    async (file) => [file, await readInTurn(path.join(root, file)).catch(noFile)] as const,
  );
  return new Map(await Promise.all(read));
}

/** The text of bytes, or null when they are not UTF-8 text. A byte order mark stays in it, so that writing the text
    back gives the same bytes. */
export function textOf(bytes: Buffer): string | null {
  if (bytes.includes(0)) return null;
  const text = bytes.toString('utf8');
  return Buffer.from(text, 'utf8').equals(bytes) ? text : null;
}

/** The text of a file the program has to understand; null when there is none. */
export function readText(root: string, file: string): string | null {
  const bytes = readBytes(root, file);
  if (!bytes) return null;
  const text = textOf(bytes);
  if (text === null) throw refuse('unreadable_file', `${file} is not UTF-8 text.`, [file]);
  return text;
}

/** Where a JSON text goes wrong; its end when it only stops too early. For a character it did not expect V8 names no
    place: that is the last one of the shortest start it says so of. */
function wrongAt(text: string): number {
  const fault = (end: number): string => {
    try {
      JSON.parse(text.slice(0, end));
      return '';
    } catch (error) {
      return (error as Error).message;
    }
  };
  const unexpected = (end: number): boolean => / is not valid JSON$/.test(fault(end));
  if (!unexpected(text.length))
    return Number(/JSON at position (\d+)/.exec(fault(text.length))?.[1] ?? text.length);
  let [right, wrong] = [0, text.length];
  while (wrong - right > 1) {
    const middle = Math.floor((right + wrong) / 2);
    if (unexpected(middle)) wrong = middle;
    else right = middle;
  }
  return right;
}

/** A JSON object of the project; null when there is no such file. A file that does not parse is told with its line. */
export function readJson(root: string, file: string): Record<string, unknown> | null {
  const text = readText(root, file)?.replace(/^﻿/, '');
  if (text === undefined) return null;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    const line = text.slice(0, wrongAt(text)).split('\n').length;
    throw refuse('unreadable_file', `${file}:${line} is not valid JSON.`, [`${file}:${line}`]);
  }
  if (!json || typeof json !== 'object' || Array.isArray(json))
    throw refuse('unreadable_file', `${file}:1 is not a JSON object.`, [`${file}:1`]);
  return json as Record<string, unknown>;
}

/** The kind of thing at a path of the project. */
export function kindOf(root: string, file: string): 'file' | 'folder' | null {
  const stat = fs.statSync(path.join(root, file), { throwIfNoEntry: false });
  return stat?.isFile() ? 'file' : stat?.isDirectory() ? 'folder' : null;
}

/** The files that can name a value or import a part. */
export const READ = /\.(css|scss|sass|less|[cm]?[jt]sx?|vue|svelte|html?|mdx|svg)$/i;

const LEFT_OUT = new Set(['.git', 'node_modules', 'dist']);
/** Every file under a folder of the project, from the root, sorted. Links to folders are not followed. */
export function filesUnder(root: string, folder: string): string[] {
  const files: string[] = [];
  const walk = (at: string): void => {
    for (const entry of fs.readdirSync(path.join(root, at), { withFileTypes: true })) {
      if (LEFT_OUT.has(entry.name)) continue;
      const file = path.posix.join(at, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile() || kindOf(root, file) === 'file') files.push(file);
    }
  };
  if (kindOf(root, folder) === 'folder') walk(folder);
  return files.sort();
}

/** Whether a file is a folder's, or the file itself. */
export const isUnder = (file: string, folder: string): boolean =>
  folder === '.' || file === folder || file.startsWith(folder + '/');
