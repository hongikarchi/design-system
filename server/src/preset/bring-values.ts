import { readCss, splitSelectors } from '../project/css.ts';
import { applyEdits } from '../project/edit-css.ts';
import { readText } from '../project/files.ts';
import type { Found, ReadValue, ValueFile } from '../project/values.ts';

interface Rule {
  selector: string;
  lines: string[];
}

/** The declarations of a value that hold: at the root and under each theme. */
export const holding = ({ atRoot, atThemes }: ReadValue): Found[] => [
  ...atRoot.slice(-1),
  ...[...atThemes.values()].map((all) => all.at(-1)!),
];

/** Declarations as their files write them, by the selector they stand under. */
function rulesOf(
  textOf: (file: string) => string,
  declarations: Found[],
): { rules: Rule[]; left: string[] } {
  const rules = new Map<string, Rule>();
  const left = new Set<string>();
  for (const d of declarations) {
    const { name } = d;
    if (d.selector.startsWith('@')) {
      left.add(name);
      continue;
    }
    const text = textOf(d.file);
    const rule = rules.get(d.selector) ?? { selector: d.selector, lines: [] };
    rules.set(d.selector, rule);
    // a number kept as written stays kept in the project
    if (/\/\*\s*prettier-ignore\s*\*\/\s*$/.test(text.slice(0, d.start)))
      rule.lines.push('/* prettier-ignore */');
    // a value put over several lines for a comment beside it stands on one again, where it fits
    const short = `${name}: ${d.value.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')')};`;
    const own = text.slice(d.valueStart, d.valueEnd);
    rule.lines.push(own.includes('\n') && short.length < 98 ? short : `${name}: ${own};`);
  }
  // the root first: a theme must come after what it changes
  const list = [...rules.values()];
  const root = (rule: Rule): number => (rule.selector === ':root' ? 0 : 1);
  return { rules: list.sort((a, b) => root(a) - root(b)), left: [...left] };
}

/** A value file's text with the values of a preset added: each declaration after the project's last one under the
    same selector, else in a rule of its own at the end. `left` names those declared under a condition, whose
    conditional declaration is not brought. */
export function bringValues(
  file: ValueFile,
  presetRoot: string,
  values: ReadValue[],
): { text: string; left: string[] } {
  return addRules(file, (from) => readText(presetRoot, from)!, values.flatMap(holding));
}

/** The same of any declarations; `textOf` gives the text of the file each stands in. */
export function addRules(
  file: ValueFile,
  textOf: (file: string) => string,
  declarations: Found[],
): { text: string; left: string[] } {
  const { rules, left } = rulesOf(textOf, declarations);
  const eol = file.text.includes('\r\n') ? '\r\n' : '\n';
  let { text } = file;
  for (const { selector, lines } of rules) {
    const sheet = readCss(text, file.file);
    const body = lines.map((line) => `  ${line.replace(/\r?\n/g, eol)}`).join(eol);
    const last = sheet.declarations.filter((d) => d.selector === selector).at(-1);
    const empty = sheet.rootBlocks.find(({ start, end }) => !text.slice(start, end).trim());
    if (last && text[last.end - 1] === ';') {
      // after what is said of the last one on its own line
      const said = /^[ \t]*\/\*(?:(?!\*\/).)*\*\/(?=[ \t]*\r?\n)/.exec(text.slice(last.end));
      const at = last.end + (said?.[0].length ?? 0);
      text = applyEdits(text, [{ start: at, end: at, text: eol + body }]);
    } else if (selector === ':root' && empty)
      text = applyEdits(text, [{ ...empty, text: eol + body + eol }]);
    else {
      const before = text.trim() ? text.trimEnd() + eol + eol : '';
      text = `${before}${splitSelectors(selector).join(`,${eol}`)} {${eol}${body}${eol}}${eol}`;
    }
  }
  return { text, left };
}
