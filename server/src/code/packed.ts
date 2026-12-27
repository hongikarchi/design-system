/* Pictures and fonts packed into a page or a stylesheet as `data:` addresses: megabytes that say nothing about its
   colours and sizes, or, in an SVG, a picture's own.

   A script has to stay one without them. So an address ends before anything that may end the string it stands in: taking
   out too little leaves a bit of a picture, too much leaves a script nobody can read. */

const HEADER = /data:(?:[\w.+-]+\/[\w.+-]+)?(?:;[\w.+-]+(?:=[\w.+-]+)?)*,/iy;
const BASE64 = /[\w+/=%-]*/y;
/** An address without quotes ends where one in `url()` or in an attribute does, and where a template's code begins. */
const BARE = /(?:[^\s"'`()<>\\$]+|\\[^\s"'`()<>]|\$(?!\{))*/y;
/** The value of an attribute, in quotes, inside a picture, whose signs may be written as `%20`. After a script's string
    comes none of what a value starts with. */
const VALUE = /(["'])(?:(?:[\w#%-]|\.\d)[^"'`\\$\r\n]*)?\1(?=[ \t\r\n/>?%])/y;

/** The text without what its `data:` addresses hold. The addresses stay, empty, and so does every line. */
export function withoutPacked(text: string): string {
  let out = '';
  let kept = 0;
  for (const [from, end] of packedCuts(text)) {
    out += text.slice(kept, from);
    kept = end;
  }
  return out + text.slice(kept);
}

/** Where a place of `withoutPacked(text)` lies in `text`. */
export function rawPlace(text: string): (at: number) => number {
  const cuts = packedCuts(text);
  return (at) => {
    let shift = 0;
    for (const [from, end] of cuts) if (from - shift <= at) shift += end - from;
    return at + shift;
  };
}

/** The spans `withoutPacked` takes out, in order. */
function packedCuts(text: string): [from: number, end: number][] {
  const cuts: [number, number][] = [];
  const find = /data:/gi;
  for (let m = find.exec(text); m; m = find.exec(text)) {
    HEADER.lastIndex = m.index;
    const header = HEADER.exec(text)?.[0];
    if (!header) continue;
    const from = m.index + header.length;
    const before = text[m.index - 1] ?? '';
    let end = from;
    if (/;base64,$/i.test(header)) end = after(BASE64, text, from);
    else if (/["'`]/.test(before)) end = closing(text, from, before, text[m.index - 2] === '\\');
    else if (/[(=]/.test(before)) end = after(BARE, text, from);
    if (end > from) cuts.push([from, end]);
    find.lastIndex = end;
  }
  return cuts;
}

function after(pattern: RegExp, text: string, from: number): number {
  pattern.lastIndex = from;
  return from + (pattern.exec(text)?.[0].length ?? 0);
}

/** Where an address in quotes ends: where its quote closes it, its line ends, or something else ends it before: a
    template, its code, or a string that the quote stands in (`'<img src="data:…,' + svg + '">'`), which any other quote
    may be that is not one of a picture's attributes. `escaped`: the quote stands as `\"` in a script's text. */
function closing(text: string, from: number, quote: string, escaped: boolean): number {
  for (let i = from; i < text.length; i += 1) {
    const c = text[i]!;
    if (c === '\n' || c === '\r' || c === quote || c === '`') return i;
    if (c === '$' && text[i + 1] === '{') return i;
    if (c === '"' || c === "'") {
      VALUE.lastIndex = i;
      const value = /=$|%3d$/i.test(text.slice(i - 3, i)) && VALUE.exec(text)?.[0];
      if (!value) return i;
      i += value.length - 1;
    } else if (c === '\\') {
      i += 1;
      // a string that goes on in the next line does so by this one
      if ((escaped && text[i] === quote) || text[i] === '\n' || text[i] === '\r') return i - 1;
    }
  }
  return text.length;
}
