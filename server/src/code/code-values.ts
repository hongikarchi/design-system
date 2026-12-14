import type { CodeValue } from '../../../contracts/operations.ts';
import { projectFiles } from '../project/git.ts';
import { WEB_MIRROR, type ProjectLayout } from '../project/layout.ts';
import { readCode } from './code-files.ts';
import { literalsOf, sizeNames, sizeOfVariable, variablesIn, type Literal } from './literals.ts';
import { LOOK_ATTRIBUTES, markupOf } from './markup.ts';
import { pixels, scriptLiterals } from './script-literals.ts';
import { scriptStyles } from './script-styles.ts';
import { parseScript } from './script.ts';
import { stylesOf, type Style } from './styles.ts';

/* `list_code_values` (docs/SPEC.md, "Building a design system back from code"). */

const SHEET = /\.s?css$/i;
const PAGE = /\.html?$/i;
const SCRIPT = /\.[cm]?[jt]sx?$/i;
/** A script without any of these words declares nothing; parsing it would only take time. */
const LOOKS =
  /style|font|color|background|border|margin|padding|gap|fill|stroke|#[\da-f]{3}|rgb|hsl/i;
/** The `type` of a <script> that is JavaScript. */
const JAVASCRIPT = /^(|module|(text|application)\/(javascript|babel|jsx))$/;

/** A declaration, and whether it is only a script's own text outside every style. */
type Placed = Style & { loose?: boolean };

/** The declarations of a file, each at its place in it; `whole` is false when a script in it does not parse. */
function stylesIn(file: string, text: string): { styles: Placed[]; whole: boolean } {
  if (SHEET.test(file)) return { styles: stylesOf(text, /\.scss$/i.test(file)), whole: true };
  if (SCRIPT.test(file)) {
    if (!LOOKS.test(text)) return { styles: [], whole: true };
    const program = parseScript(file, text);
    if (!program) return { styles: [], whole: false };
    const loose = scriptLiterals(program, text).map((style) => ({ ...style, loose: true }));
    return { styles: [...scriptStyles(program, text), ...loose], whole: true };
  }
  let whole = true;
  const styles = markupOf(text).flatMap((piece): Placed[] => {
    if (piece.kind === 'attribute') {
      const value = pixels(piece.text, piece.scaled);
      return value === null
        ? []
        : [{ property: LOOK_ATTRIBUTES[piece.name]!, value, at: piece.at }];
    }
    let inside: Placed[] = [];
    if (piece.kind !== 'script') inside = stylesOf(piece.text);
    else if (JAVASCRIPT.test(piece.name)) {
      const read = stylesIn('page.js', piece.text);
      inside = read.styles;
      whole &&= read.whole;
    }
    return inside.map((style) => ({ ...style, at: piece.at + style.at }));
  });
  return { styles, whole };
}

export interface FileLiteral extends Literal {
  line: number;
  /** Found in a script outside every style. */
  loose: boolean;
  /** The variable it is the value of, for a size that counts only if type is set in that variable. */
  variable?: string;
}
export interface FileLiterals {
  /** In the order they are written. */
  literals: FileLiteral[];
  whole: boolean;
  /** The variables type is set in here, and what each variable declared here refers to. */
  sizes: string[];
  refers: [name: string, to: string[]][];
}

export function literalsIn(file: string, text: string): FileLiterals {
  const { styles, whole } = stylesIn(file, text);
  const found = new Map<string, Omit<FileLiteral, 'line'>>();
  const sizes: string[] = [];
  const refers: FileLiterals['refers'] = [];
  const add = (one: Literal, from: number, more: { loose: boolean; variable?: string }): void => {
    const at = from + one.at;
    // what a style says is read first: the same characters are not counted again as a script's own
    const id = `${one.kind} ${at}`;
    if (!found.has(id)) found.set(id, { ...one, at, ...more });
  };
  for (const { property, value, at, loose = false } of styles) {
    for (const one of literalsOf(property, value))
      if (!loose || one.kind !== 'space') add(one, at, { loose });
    sizes.push(...sizeNames(property, value));
    if (!/^(--|\$)/.test(property)) continue;
    refers.push([property, variablesIn(value)]);
    for (const one of sizeOfVariable(value)) add(one, at, { loose, variable: property });
  }
  let line = 1;
  let read = 0;
  const literals = [...found.values()]
    .sort((a, b) => a.at - b.at)
    .map((one) => {
      for (; read < one.at; read += 1) if (text[read] === '\n') line += 1;
      return { ...one, line };
    });
  return { literals, whole, sizes, refers };
}

/** Whether a file is made from others: a bundle or a minified copy. A wrong yes costs little (`readCodeValues`). */
function isBuilt(file: string, text: string): boolean {
  if (PAGE.test(file)) return false;
  if (/\.min\.\w+$|(^|\/)(dist|vendor)\//i.test(file)) return true;
  if (/__webpack_require__|^\s*\/\/ ?#region \S+\.\w+$/m.test(text)) return true;
  // a bundler names each file it puts in on a line of its own
  const named = text.match(/^\s*(\/\/|\/\*) (\S+\/)?[\w@.-]+\.([cm]?[jt]sx?|s?css)( \*\/)?$/gm);
  if (named && named.length >= 3) return true;
  return text.length > 5000 && text.length / text.split('\n').length > 1000;
}

const literalsOfFile = (file: string, text: string) => {
  const { whole, ...found } = literalsIn(file, text);
  return { found: { ...found, built: isBuilt(file, text) }, whole };
};

/** Every literal colour, type size and spacing of a project's code, the most used first within its kind. */
export async function readCodeValues({
  root,
  valueFiles,
}: ProjectLayout): Promise<{ values: CodeValue[]; skipped: string[] }> {
  // the mirror says the value files' values again
  const own = new Set([...valueFiles, WEB_MIRROR]);
  const files = (await projectFiles(root, { tracked: true })).filter(
    (file) => !own.has(file) && [SHEET, PAGE, SCRIPT].some((kind) => kind.test(file)),
  );
  const read: { file: string; built: boolean; literals: FileLiteral[] }[] = [];
  const sizes = new Set<string>();
  const refers: FileLiterals['refers'] = [];
  const skipped = await readCode(root, files, 'literals', literalsOfFile, (file, found) => {
    read.push({ file, built: found.built, literals: found.literals });
    for (const name of found.sizes) sizes.add(name);
    refers.push(...found.refers);
  });
  // a size variable may take its size from another one
  for (let before = -1; before < sizes.size;) {
    before = sizes.size;
    for (const [name, to] of refers) if (sizes.has(name)) for (const one of to) sizes.add(one);
  }

  interface Entry extends CodeValue {
    texts: Map<string, number>;
    loose: boolean;
  }
  const entries = new Map<string, Entry>();
  const enter = (built: boolean): void => {
    // a built file repeats its sources: it adds only what no other file has
    const known = new Set(built ? entries.keys() : []);
    for (const { file, literals } of read.filter((one) => one.built === built))
      for (const { kind, key, text, line, loose, variable } of literals) {
        const id = `${kind} ${key}`;
        if (known.has(id) || (variable && !sizes.has(variable))) continue;
        const entry = entries.get(id) ?? {
          kind,
          value: '',
          where: [],
          texts: new Map<string, number>(),
          loose: true,
        };
        entries.set(id, entry);
        entry.where.push(`${file}:${line}`);
        entry.loose &&= loose;
        entry.texts.set(text, (entry.texts.get(text) ?? 0) + 1);
      }
  };
  enter(false);
  enter(true);

  const order = ['color', 'type', 'space'];
  const values = [...entries.values()]
    .map(({ kind, where, texts, loose }): CodeValue => {
      // of several writings of the same value, the one used most
      const value = [...texts].reduce((most, one) => (one[1] > most[1] ? one : most))[0];
      return { kind, value, where, ...(loose ? { in_script: true as const } : {}) };
    })
    .sort(
      (a, b) =>
        order.indexOf(a.kind) - order.indexOf(b.kind) ||
        Number(a.in_script ?? false) - Number(b.in_script ?? false) ||
        b.where.length - a.where.length ||
        a.value.localeCompare(b.value, 'en', { numeric: true }),
    );
  return { values, skipped };
}
