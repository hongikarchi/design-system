import { afterString, HOLE } from './literals.ts';

/* Reads the declarations of any stylesheet or style attribute, CSS or SCSS. Unlike project/css.ts, which reads a
   project's own value files to change them and refuses what it cannot read, this only looks: a mistake in the text
   costs the declaration it is in, not the file. */

export interface Style {
  /** In lower case; an SCSS variable with its `$`. */
  property: string;
  value: string;
  /** Where the value starts in the text. */
  at: number;
}

const blank = (text: string): string => text.replace(/[^\r\n]/g, ' ');

/** The text with its comments blanked and SCSS's `#{…}` made holes, every character staying at its place. */
function bare(text: string, scss: boolean): string {
  let out = '';
  for (let i = 0; i < text.length;) {
    const c = text[i]!;
    let end = i + 1;
    let put: string | null = null;
    if (c === '\\') end = i + 2;
    else if (c === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2);
      end = close < 0 ? text.length : close + 2;
      put = blank(text.slice(i, end));
    } else if (scss && c === '/' && text[i + 1] === '/') {
      const close = text.indexOf('\n', i);
      end = close < 0 ? text.length : close;
      put = blank(text.slice(i, end));
    } else if (scss && c === '#' && text[i + 1] === '{') {
      const close = text.indexOf('}', i);
      end = close < 0 ? text.length : close + 1;
      put = HOLE.repeat(end - i);
    } else if (c === '"' || c === "'") {
      // a string ends with its line at the latest, so that a stray quote does not swallow the rest
      const close = afterString(text, i);
      const line = text.slice(i, close).search(/(?<!\\)(?:\\\\)*[\r\n]/);
      end = line < 0 ? close : i + line;
    } else if (
      /^url\(\s*[^\s"']/i.test(text.slice(i, i + 12)) &&
      !/[\w-]/.test(text[i - 1] ?? '')
    ) {
      const close = text.indexOf(')', i);
      end = close < 0 ? text.length : close + 1;
    }
    out += put ?? text.slice(i, end);
    i = end;
  }
  return out;
}

/** Every declaration of a text. `scss` reads what only SCSS has; an attribute's text is read like a block's inside. */
export function stylesOf(source: string, scss = false): Style[] {
  const text = bare(source, scss);
  const styles: Style[] = [];
  const statement = (from: number, to: number): void => {
    const named = /^[\s﻿]*(\$?[\w-]+)\s*:/.exec(text.slice(from, to));
    if (!named) return;
    const at = from + named[0].length;
    styles.push({ property: named[1]!.toLowerCase(), value: text.slice(at, to), at });
  };
  let from = 0;
  let depth = 0;
  for (let i = 0; i < text.length;) {
    const c = text[i]!;
    if (c === '"' || c === "'") {
      const end = afterString(text, i);
      const line = text.slice(i, end).search(/[\r\n]/);
      i = line < 0 ? end : i + line;
      continue;
    }
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (/^url\(\s*[^\s"']/i.test(text.slice(i, i + 12))) {
      const close = text.indexOf(')', i);
      i = close < 0 ? text.length : close + 1;
      continue;
    }
    if (c === '(') depth += 1;
    else if (c === ')') depth = Math.max(0, depth - 1);
    else if (c === '{' || c === '}' || (c === ';' && !depth)) {
      // what stands before a "{" is a selector, however much `a:hover` looks like a declaration
      if (c !== '{') statement(from, i);
      from = i + 1;
      depth = 0;
    }
    i += 1;
  }
  statement(from, text.length);
  return styles;
}
