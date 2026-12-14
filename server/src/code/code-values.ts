import type { CodeValue } from '../../../contracts/operations.ts';
import { projectFiles } from '../project/git.ts';
import { WEB_MIRROR, type ProjectLayout } from '../project/layout.ts';
import { readCode } from './code-files.ts';
import { literalsOf, type Literal } from './literals.ts';
import { LOOK_ATTRIBUTES, markupOf } from './markup.ts';
import { scriptStyles } from './script-styles.ts';
import { parseScript } from './script.ts';
import { stylesOf, type Style } from './styles.ts';

/* `list_code_values` (docs/SPEC.md, "Building a design system back from code"). */

const SHEET = /\.s?css$/i;
const PAGE = /\.html?$/i;
const SCRIPT = /\.[cm]?[jt]sx?$/i;
/** A script without any of these words declares nothing; parsing it would only take time. */
const LOOKS = /style|font|color|background|border|margin|padding|gap/i;
/** The `type` of a <script> that is JavaScript. */
const JAVASCRIPT = /^(|module|(text|application)\/(javascript|babel|jsx))$/;

/** The declarations of a file, each at its place in it; `whole` is false when a script in it does not parse. */
function stylesIn(file: string, text: string): { styles: Style[]; whole: boolean } {
  if (SHEET.test(file)) return { styles: stylesOf(text, /\.scss$/i.test(file)), whole: true };
  if (SCRIPT.test(file)) {
    if (!LOOKS.test(text)) return { styles: [], whole: true };
    const program = parseScript(file, text);
    return { styles: program ? scriptStyles(program, text) : [], whole: !!program };
  }
  let whole = true;
  const styles = markupOf(text).flatMap((piece): Style[] => {
    if (piece.kind === 'attribute') {
      // SVG's type size may be a bare number, which is pixels
      const value = /^\s*[\d.]+\s*$/.test(piece.text) ? piece.text.trim() + 'px' : piece.text;
      return [{ property: LOOK_ATTRIBUTES[piece.name]!, value, at: piece.at }];
    }
    let inside: Style[] = [];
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

/** The literals of one file in the order they are written. */
export function literalsIn(
  file: string,
  text: string,
): { literals: (Literal & { line: number })[]; whole: boolean } {
  const { styles, whole } = stylesIn(file, text);
  const found = styles
    .flatMap(({ property, value, at }) =>
      literalsOf(property, value).map((one) => ({ ...one, at: at + one.at })),
    )
    .sort((a, b) => a.at - b.at);
  let line = 1;
  let read = 0;
  const literals = found.map((one) => {
    for (; read < one.at; read += 1) if (text[read] === '\n') line += 1;
    return { ...one, line };
  });
  return { literals, whole };
}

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
  const entries = new Map<string, CodeValue & { texts: Map<string, number> }>();
  const skipped = await readCode(root, files, (file, text) => {
    const { literals, whole } = literalsIn(file, text);
    for (const { kind, key, text: written, line } of literals) {
      const id = `${kind} ${key}`;
      const entry = entries.get(id) ?? {
        kind,
        value: '',
        where: [],
        texts: new Map<string, number>(),
      };
      entries.set(id, entry);
      entry.where.push(`${file}:${line}`);
      entry.texts.set(written, (entry.texts.get(written) ?? 0) + 1);
    }
    return whole;
  });
  const order = ['color', 'type', 'space'];
  const values = [...entries.values()]
    .map(({ kind, where, texts }): CodeValue => {
      // of several writings of the same value, the one used most
      const value = [...texts].reduce((most, one) => (one[1] > most[1] ? one : most))[0];
      return { kind, value, where };
    })
    .sort(
      (a, b) =>
        order.indexOf(a.kind) - order.indexOf(b.kind) ||
        b.where.length - a.where.length ||
        a.value.localeCompare(b.value, 'en', { numeric: true }),
    );
  return { values, skipped };
}
