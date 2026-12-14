import { refuse } from '../errors.ts';

/* Reads the custom properties of a CSS file with the exact place of each, so that a change replaces a value's own
   characters and leaves every other byte of the file as it was. It reads only what it needs of CSS: blocks, their
   selectors, declarations, @import, comments, strings and brackets. */

export interface Declaration {
  /** With its `--`. */
  name: string;
  /** As written, comments left out and a value over several lines put on one. */
  value: string;
  /** Where the value stands in the text: from its first character to after its last, comments around it left out. */
  valueStart: number;
  valueEnd: number;
  /** Where the whole declaration stands, its `;` included. */
  start: number;
  end: number;
  /** Counted from 1. */
  line: number;
  /** The selector and the conditions around it, as one text: `:root`, `[data-mode='dark']`,
      `@media (min-width: 600px) :root`. */
  selector: string;
  /** Whether that is the root itself, under no condition. */
  isRoot: boolean;
}
export interface Import {
  path: string;
  line: number;
}
/** A `:root` block: where its content starts and where its closing bracket stands. */
export interface RootBlock {
  start: number;
  end: number;
}
export interface Sheet {
  declarations: Declaration[];
  imports: Import[];
  rootBlocks: RootBlock[];
}

/** At-rules that only group: what is inside applies as if it stood outside. */
const PLAIN = /^@(layer)\b/i;

const CLOSER: Record<string, string> = { '(': ')', '[': ']', '{': '}' };

interface Block {
  prelude: string;
  contentStart: number;
}

const oneLine = (text: string): string => text.replace(/\s*[\r\n]+\s*/g, ' ').trim();

/** Where a comment or a string that starts here ends, or null when neither starts here. */
function skip(text: string, at: number, fail: (at: number, what: string) => never): number | null {
  const c = text[at];
  if (c === '/' && text[at + 1] === '*') {
    const end = text.indexOf('*/', at + 2);
    return end < 0 ? fail(at, 'a comment that is not closed') : end + 2;
  }
  if (c !== '"' && c !== "'") return null;
  for (let i = at + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === c) return i + 1;
    else if (text[i] === '\n') break;
  }
  return fail(at, 'a string that is not closed');
}

/** A piece of CSS with its comments taken out. */
export function withoutComments(text: string): string {
  return text.replace(
    /("(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*')|\/\*[\s\S]*?\*\//g,
    '$1',
  );
}

/** Reads a CSS text; `file` names it in an error. */
export function readCss(text: string, file: string): Sheet {
  const lineStarts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) lineStarts.push(i + 1);
  const lineOf = (at: number): number => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (lineStarts[middle]! <= at) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
  const fail = (at: number, what: string): never => {
    throw refuse('unreadable_file', `${file}:${lineOf(at)} cannot be read: ${what}.`, [
      `${file}:${lineOf(at)}`,
    ]);
  };

  const sheet: Sheet = { declarations: [], imports: [], rootBlocks: [] };
  const open: Block[] = [];
  /** Where each comment passed so far starts, and where it ends. */
  const comments = new Map<number, number>();
  const pass = (at: number): number | null => {
    const end = skip(text, at, fail);
    if (end !== null && text[at] === '/') comments.set(at, end);
    return end;
  };

  /** The selector of the block the reader is in, and whether it is the bare root. */
  const where = (): { selector: string; isRoot: boolean } => {
    const around = open.map((b) => b.prelude).filter((p) => !PLAIN.test(p));
    const selector = around.join(' ');
    const isRoot =
      around.length === 1 &&
      !around[0]!.startsWith('@') &&
      splitSelectors(around[0]!).includes(':root');
    return { selector, isRoot };
  };

  /** One statement without a block: a declaration or an at-rule. */
  const statement = (from: number, to: number, end: number): void => {
    let start = from;
    for (let next; start < to; start = next) {
      if (/[\s﻿]/.test(text[start]!)) next = start + 1;
      else if (text.startsWith('/*', start)) next = skip(text, start, fail)!;
      else break;
    }
    if (start >= to) return;
    const piece = text.slice(start, to);
    const imported = /^@import\s+(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^'")\s;]+))/i.exec(piece);
    if (imported) {
      sheet.imports.push({
        path: (imported[1] ?? imported[2] ?? imported[3])!,
        line: lineOf(start),
      });
      return;
    }
    const named = /^(--(?:[\w-]|[^\x00-\x7f]|\\.)+)(?:\s|\/\*[\s\S]*?\*\/)*:/.exec(piece);
    if (!named || !open.length) return;
    // the value's own characters: from the first to the last that is neither a space nor in a comment
    let valueStart = -1;
    let valueEnd = start + named[0].length;
    let value = '';
    for (let i = valueEnd; i < to; i += 1) {
      const past = comments.get(i);
      if (past !== undefined) {
        i = past - 1;
        continue;
      }
      value += text[i]!;
      if (/\s/.test(text[i]!)) continue;
      if (valueStart < 0) valueStart = i;
      valueEnd = i + 1;
    }
    if (valueStart < 0) valueStart = valueEnd;
    sheet.declarations.push({
      name: named[1]!,
      value: oneLine(value),
      valueStart,
      valueEnd,
      start,
      end,
      line: lineOf(start),
      ...where(),
    });
  };

  let from = 0;
  for (let i = 0; i < text.length;) {
    const past = pass(i);
    if (past !== null) {
      i = past;
      continue;
    }
    const c = text[i]!;
    if (c === '\\') i += 2;
    else if (c === '(' || c === '[' || (c === '{' && isProperty(text.slice(from, i)))) {
      // a bracket inside a statement is passed over whole: a `;` in it ends nothing
      const closers = [CLOSER[c]!];
      const at = i;
      // an unquoted address may hold quotes, stars and slashes that mean nothing
      const address =
        c === '(' && /url$/i.test(text.slice(from, i)) && !/^\s*["']/.test(text.slice(i + 1));
      for (i += 1; closers.length;) {
        if (i >= text.length) fail(at, `a "${c}" that is not closed`);
        const end = address ? null : pass(i);
        if (end !== null) {
          i = end;
          continue;
        }
        const inner = text[i]!;
        if (inner === '\\') i += 1;
        else if (inner === closers.at(-1)) closers.pop();
        else if (!address && inner in CLOSER) closers.push(CLOSER[inner]!);
        else if (!address && /[)\]}]/.test(inner)) fail(at, `a "${c}" that is not closed`);
        i += 1;
      }
    } else if (c === ';') {
      statement(from, i, i + 1);
      i += 1;
      from = i;
    } else if (c === '{') {
      const prelude = oneLine(withoutComments(text.slice(from, i).replace(/^﻿/, '')));
      i += 1;
      open.push({ prelude, contentStart: i });
      from = i;
    } else if (c === '}') {
      if (!open.length) fail(i, 'a "}" that opens nowhere');
      statement(from, i, i);
      if (where().isRoot) sheet.rootBlocks.push({ start: open.at(-1)!.contentStart, end: i });
      open.pop();
      i += 1;
      from = i;
    } else i += 1;
  }
  if (open.length) fail(open.at(-1)!.contentStart, 'a "{" that is not closed');
  statement(from, text.length, text.length);
  return sheet;
}

/** Whether what stands before a bracket is the start of a custom property, whose value may hold `{}`. */
const isProperty = (before: string): boolean => /^[\s﻿]*--[\w-]+\s*:/.test(withoutComments(before));

/** The selectors of a list, split at the commas outside brackets and strings. */
export function splitSelectors(list: string): string[] {
  return (list.match(/(?:\([^)]*\)|\[[^\]]*\]|"[^"]*"|'[^']*'|[^,])+/g) ?? []).map((s) => s.trim());
}
