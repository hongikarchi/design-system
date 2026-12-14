/* Pictures and fonts packed into a page or a stylesheet as `data:` addresses: megabytes that say nothing about its
   colours and sizes, or, in an SVG, a picture's own. */

const HEADER = /data:(?:[\w.+-]+\/[\w.+-]+)?(?:;[\w.+-]+(?:=[\w.+-]+)?)*,/iy;
const BASE64 = /[\w+/=%-]*/y;
/** An address without quotes ends where one in `url()` or in an attribute does. */
const BARE = /[^\s"'`()<>]*/y;

/** The text without what its `data:` addresses hold. The addresses stay, empty, and so does every line. */
export function withoutPacked(text: string): string {
  let out = '';
  let kept = 0;
  const find = /data:/gi;
  for (let m = find.exec(text); m; m = find.exec(text)) {
    HEADER.lastIndex = m.index;
    const header = HEADER.exec(text)?.[0];
    if (!header) continue;
    const from = m.index + header.length;
    const quote = text[m.index - 1] ?? '';
    let end = from;
    if (/;base64,$/i.test(header)) end = after(BASE64, text, from);
    else if (/["'`]/.test(quote)) end = closing(text, from, quote, text[m.index - 2] === '\\');
    else if (/[(=]/.test(quote)) end = after(BARE, text, from);
    out += text.slice(kept, from);
    kept = end;
    find.lastIndex = end;
  }
  return out + text.slice(kept);
}

function after(pattern: RegExp, text: string, from: number): number {
  pattern.lastIndex = from;
  return from + (pattern.exec(text)?.[0].length ?? 0);
}

/** Where the quote that opened an address closes it, or its line ends. `escaped`: it stands as `\"` in a script's text. */
function closing(text: string, from: number, quote: string, escaped: boolean): number {
  for (let i = from; i < text.length; i += 1) {
    const c = text[i]!;
    if (c === '\n' || c === '\r') return i;
    if (c === '\\') {
      if (escaped && text[i + 1] === quote) return i;
      i += 1;
    } else if (c === quote) return i;
  }
  return text.length;
}
