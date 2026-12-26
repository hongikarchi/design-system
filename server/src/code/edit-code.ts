import path from 'node:path';
import { PAGE, SCRIPT } from './code-files.ts';
import type { CodeUse } from './literals.ts';

/* What a write needs of a project's own code (docs/SPEC.md, "Building a design system back from code"): where a use
   stands in the file, and which stylesheets a page loads. Texts in, texts out: nothing is read or written here. */

/** Where a use is in the file as it is, and what it is written as there; null when it is not there as read. */
export function placeOf(raw: string, toRaw: (at: number) => number, file: string, use: CodeUse) {
  const at = toRaw(use.at);
  // the text read has its runs of white space made one
  const spaced = new RegExp(
    use.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'),
    'y',
  );
  spaced.lastIndex = at;
  const written = spaced.exec(raw)?.[0];
  if (written) return { at, length: written.length, quoted: false };
  // a bare number of a script's style object is a length in pixels: it becomes a string
  const number = /-?(\d+\.?\d*|\.\d+)/y;
  number.lastIndex = at;
  const digits = SCRIPT.test(file) || PAGE.test(file) ? number.exec(raw)?.[0] : undefined;
  if (digits && `${digits}px` === use.text) return { at, length: digits.length, quoted: true };
  return null;
}

/** The pages that load a file, by the stylesheets they link. */
export function linksOf(page: string, text: string): string[] {
  const links: string[] = [];
  for (const [tag] of text.matchAll(/<link\b[^>]*>/gi)) {
    if (!/\brel\s*=\s*["']?stylesheet/i.test(tag)) continue;
    const href = /\bhref\s*=\s*["']?([^"'\s>]+)/i.exec(tag)?.[1];
    if (!href || /^([a-z]+:)?\/\//i.test(href)) continue;
    links.push(
      path.posix.normalize(
        path.posix.join(
          href.startsWith('/') ? '.' : path.posix.dirname(page),
          href.replace(/[?#].*$/, ''),
        ),
      ),
    );
  }
  return links;
}

/** Keep a line-based diff when possible. Inline heads can take the link immediately after the opening tag. */
export function withLink(page: string, text: string, valueFile: string): string | null {
  const href = path.posix.relative(path.posix.dirname(page), valueFile);
  const head = /<head(?=[\s>])(?:[^>"']|"[^"]*"|'[^']*')*>/i.exec(text);
  if (!head) return null;
  const start = head.index + head[0].length;
  const end = text.slice(start).search(/<\/head\s*>/i);
  const first = /^([ \t]*)<(link\b[^>]*\brel\s*=\s*["']?stylesheet|style\b)/im.exec(text);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  if (first && first.index >= start && (end < 0 || first.index < start + end)) {
    const at = first.index;
    return `${text.slice(0, at)}${first[1]}<link rel="stylesheet" href="${href}">${eol}${text.slice(at)}`;
  }
  return `${text.slice(0, start)}<link rel="stylesheet" href="${href}">${text.slice(start)}`;
}
