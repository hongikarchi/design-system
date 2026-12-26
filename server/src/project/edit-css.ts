import type { ValueFile } from './values.ts';

/* Changes to a CSS text that leave every other character as it is. */

export interface Edit {
  start: number;
  end: number;
  text: string;
}

/** Makes the edits, whatever their order; none may overlap. */
export function applyEdits(text: string, edits: Edit[]): string {
  return [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((now, edit) => now.slice(0, edit.start) + edit.text + now.slice(edit.end), text);
}

/** Comments turned to spaces, so that what stands before them can be looked at by place. */
const blanked = (text: string): string =>
  text.replace(
    /("(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*')|\/\*[\s\S]*?\*\//g,
    (all, kept) => (kept ? all : all.replace(/[^\n]/g, ' ')),
  );
const lineEnd = (text: string): string => (text.includes('\r\n') ? '\r\n' : '\n');

/** Adds a declaration at the end of the file's last `:root` block, in the block's own form; a file without one gets a
    block. */
export function addDeclaration({ text, sheet }: ValueFile, name: string, value: string): string {
  const declaration = `${name}: ${value};`;
  const eol = lineEnd(text);
  const block = sheet.rootBlocks.at(-1);
  if (!block) {
    const before = text.trim() ? text.replace(/\s*$/, '') + eol + eol : text;
    return `${before}:root {${eol}  ${declaration}${eol}}${eol}`;
  }
  const inside = text.slice(block.start, block.end);
  const last = block.start + inside.trimEnd().length;
  const code = blanked(inside).trimEnd();
  const at = block.start + code.length;
  const own = sheet.declarations.filter((d) => d.start >= block.start && d.end <= block.end).at(-1);
  // the last declaration of a block may stand without its `;`, also one whose value ends with a `}`
  const isOpen = /[^;{}]$/.test(code) || (code.endsWith('}') && own !== undefined && own.end >= at);
  const edits: Edit[] = isOpen ? [{ start: at, end: at, text: ';' }] : [];
  const line = own ? text.slice(text.lastIndexOf('\n', own.start) + 1, own.start) : '';
  const oneLine = inside.trim() !== '' && !inside.includes('\n');
  let added = text;
  if (oneLine) added = applyEdits(text, [{ start: last, end: last, text: ` ${declaration}` }]);
  else {
    const indent = own && /^\s+$/.test(line) ? line : '  ';
    const tail = inside.slice(inside.trimEnd().length).includes('\n') ? '' : eol;
    added = applyEdits(text, [
      { start: last, end: last, text: `${eol}${indent}${declaration}${tail}` },
    ]);
  }
  return applyEdits(added, edits);
}

/** What to take out to remove a declaration: its whole line when nothing else stands on it but its own comment. */
export function removal(text: string, { start, end }: { start: number; end: number }): Edit {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const newline = text.indexOf('\n', end);
  const to = newline < 0 ? text.length : newline + 1;
  const alone =
    text.slice(from, start).trim() === '' &&
    /^\s*(\/\*(?:(?!\*\/).)*\*\/\s*)?$/.test(text.slice(end, to));
  if (alone) return { start: from, end: to, text: '' };
  // a space that parted it from what stands before goes with it
  return { start: /[ \t]/.test(text[start - 1] ?? '') ? start - 1 : start, end, text: '' };
}
