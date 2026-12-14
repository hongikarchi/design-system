import { withoutComments } from '../project/css.ts';
import { applyEdits } from '../project/edit-css.ts';
import { READ, readBytes, readJson, textOf } from '../project/files.ts';
import { projectFiles } from '../project/git.ts';

/* Fonts are declared in a stylesheet of `public/fonts/`, which a page has to load. The program may not write a page,
   but a value file can import that stylesheet by its served address, and whatever shows the values loads them too. */

/** Whether the project is built by Vite, which finds `/fonts/fonts.css` in `public/` wherever a stylesheet imports it. */
export function usesVite(root: string): boolean {
  const manifest = readJson(root, 'package.json') ?? {};
  return ['dependencies', 'devDependencies'].some((key) =>
    Object.hasOwn((manifest[key] as object | undefined) ?? {}, 'vite'),
  );
}

/** Whether a file, a stylesheet's comments left out, names the served address. */
export function names(root: string, file: string, served: string): boolean {
  if (!READ.test(file)) return false;
  const text = textOf(readBytes(root, file) ?? Buffer.alloc(0)) ?? '';
  return (file.endsWith('.css') ? withoutComments(text) : text).includes(served.slice(1));
}

/** Whether a page, a script or a stylesheet of the project names the served file. */
export async function isLoaded(root: string, served: string): Promise<boolean> {
  return (await projectFiles(root)).some((file) => names(root, file, served));
}

/** A stylesheet with an import added before everything but its opening comments: after a rule it would not count. */
export function withImport(text: string, served: string): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const opening = /^﻿?(?:\s*(?:\/\*[\s\S]*?\*\/|@charset[^;]*;))*/.exec(text)![0].length;
  const rest = text.slice(opening);
  const gap = /^\s*/.exec(rest)![0].length;
  const line = `@import '${served}';`;
  const before = opening ? eol : '';
  const after = /^\s*@import\b/.test(rest) || !rest.trim() ? eol : eol + eol;
  return applyEdits(text, [{ start: opening, end: opening + gap, text: before + line + after }]);
}
