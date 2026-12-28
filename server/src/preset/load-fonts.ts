import { contentOf, readAhead } from '../project/contents.ts';
import { withoutComments } from '../project/css.ts';
import { applyEdits } from '../project/edit-css.ts';
import { isUnder, READ, readJson, textOf } from '../project/files.ts';
import { projectFiles } from '../project/git.ts';
import { WEB_PLACES } from '../project/layout.ts';
import type { Change } from '../write/writes.ts';
import { isFontSheet, type OpenPreset } from './presets.ts';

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
  const text = textOf(contentOf(root, file) ?? Buffer.alloc(0)) ?? '';
  return (file.endsWith('.css') ? withoutComments(text) : text).includes(served.slice(1));
}

/** Whether a page, a script or a stylesheet of the project names the served file. */
export async function isLoaded(root: string, served: string): Promise<boolean> {
  const files = (await projectFiles(root)).filter((file) => READ.test(file));
  await readAhead(root, files);
  return files.some((file) => names(root, file, served));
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

/** A family as another package or service names it: `Inter Variable` and `inter` are one. */
const plainName = (family: string): string =>
  family
    .toLowerCase()
    .replace(/\bvariable\b/, '')
    .replace(/[^a-z0-9]+/g, '');
const familiesIn = (css: string): string[] =>
  [...css.matchAll(/@font-face\s*\{[^}]*?font-family:\s*(['"]?)([^;'"}]+)\1/g)].map(
    (one) => one[2]!,
  );
/** What a file says is blanked out where it is a comment, so that the lines keep their numbers. */
const blank = (text: string, comments: RegExp): string =>
  text.replace(comments, (one) => one.replace(/[^\n]/g, ' '));

/** One way a file loads fonts: where it stands, what tells it from another way, and the families it brings. */
interface Loader {
  line: number;
  way: string;
  families: string[];
}

/** How a file loads any of the preset's families: a link of a page, an import of a stylesheet or a script, whether of
    the preset's stylesheet, of a package or of a font service, or a declaration of its own. */
function loadersIn(file: string, text: string, served: string, all: string[]): Loader[] {
  const found = new Map<string, Loader>();
  const add = (way: string, line: number, families: string[]): void => {
    const known = families.filter((family) => all.includes(family));
    // the weights of one family a package gives one by one are one way
    if (known.length && !found.has(way)) found.set(way, { line, way, families: known });
  };
  const load = (address: string, line: number): void => {
    if (address.replace(/^\.?\//, '').replace(/^public\//, '') === served.slice(1))
      return add(`the stylesheet ${line}`, line, all);
    const pack = /@fontsource(?:-variable)?\/([\w-]+)/.exec(address)?.[1];
    if (pack) return add(`package ${pack}`, line, [plainName(pack)]);
    if (/\bfonts\.(?:googleapis|bunny)\./.test(address))
      for (const [, family] of address.matchAll(/family=([^&:]+)/g))
        add(`service ${family}`, line, [
          plainName(decodeURIComponent(family!).replaceAll('+', ' ')),
        ]);
  };
  const lineAt = (said: string, at: number): number => said.slice(0, at).split('\n').length;
  if (/\.html?$/i.test(file)) {
    const said = blank(text, /<!--[\s\S]*?-->/g);
    for (const link of said.matchAll(/<link\b[^>]*>/gi)) {
      const address = /href=["']([^"']+)/i.exec(link[0])?.[1];
      if (address && /rel=["']?stylesheet/i.test(link[0])) load(address, lineAt(said, link.index));
    }
  } else if (/\.(css|scss|sass|less)$/i.test(file)) {
    const said = blank(text, /\/\*[\s\S]*?\*\//g);
    for (const one of said.matchAll(/@import\s+(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^"')\s;]+))/g))
      load(one[1] ?? one[2] ?? one[3]!, lineAt(said, one.index));
    // a family is declared in many pieces
    const own = said.search(/@font-face\b/);
    if (own >= 0) add('its own', lineAt(said, own), familiesIn(said).map(plainName));
  } else if (/\.([cm]?[jt]sx?|vue|svelte)$/i.test(file)) {
    const said = blank(text, /\/\*[\s\S]*?\*\/|^[ \t]*\/\/.*$/gm);
    for (const one of said.matchAll(/^[ \t]*import\s+(?:[^'"\n]*\sfrom\s+)?["']([^"']+)["']/gm))
      load(one[1]!, lineAt(said, one.index));
  }
  return [...found.values()];
}

/** The lines of a project, as `file:line`, that load the same family of the preset's fonts more than once on a page, as
    the project stands after a change. Two pages that each load it once are no fault. */
export async function loadedTwice(
  root: string,
  { files }: OpenPreset,
  changes: Map<string, Change>,
): Promise<string[]> {
  const present = (await projectFiles(root)).filter((file) => READ.test(file));
  await readAhead(root, present);
  const after = (file: string): string => {
    const change = changes.get(file);
    const bytes = change ? change.after : contentOf(root, file);
    return (typeof bytes === 'string' ? bytes : bytes && textOf(bytes)) ?? '';
  };
  const sheet = files.find((file) => isFontSheet(file) && after(file.to));
  if (!sheet) return [];
  const served = sheet.to.replace(/^public/, '');
  // what it brings in the project: a family whose line was taken out is not loaded by it
  const text = withoutComments(after(sheet.to));
  const brought = files.filter(
    ({ kind, to }) =>
      kind === 'fonts' &&
      to.endsWith('.css') &&
      text.includes(to.slice(WEB_PLACES.fonts.length + 1)),
  );
  const families = [
    ...new Set([text, ...brought.map(({ to }) => after(to))].flatMap(familiesIn).map(plainName)),
  ];
  const loaders = [...new Set([...present, ...changes.keys()])]
    .filter((file) => READ.test(file) && !isUnder(file, WEB_PLACES.fonts))
    .flatMap((file) =>
      loadersIn(file, after(file), served, families).map((one) => ({ ...one, file })),
    );
  const twice = new Set<(typeof loaders)[number]>();
  for (const family of families) {
    const of = loaders.filter((one) => one.families.includes(family));
    const perPage = new Map<string, number>();
    for (const { file } of of)
      if (/\.html?$/i.test(file)) perPage.set(file, (perPage.get(file) ?? 0) + 1);
    const inPages = [...perPage.values()];
    const everywhere = of.length - inPages.reduce((sum, count) => sum + count, 0);
    if (everywhere + Math.max(0, ...inPages) > 1) for (const one of of) twice.add(one);
  }
  return loaders.filter((one) => twice.has(one)).map(({ file, line }) => `${file}:${line}`);
}
