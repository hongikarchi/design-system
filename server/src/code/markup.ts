/* Finds what a page says about looks: its <style> elements, its style attributes, the attributes of SVG and old HTML
   that give a colour or a size, and its scripts. It reads tags only and forgives what browsers do. */

export interface MarkupPiece {
  kind: 'sheet' | 'style' | 'attribute' | 'script';
  /** An attribute's name; a script's `type`, empty without one. */
  name: string;
  text: string;
  /** Where the text starts in the page. */
  at: number;
  /** In a drawing with units of its own: a bare number there is no number of pixels. */
  scaled: boolean;
}

/** Attributes whose whole value is a CSS value, with the property they stand for. */
export const LOOK_ATTRIBUTES: Record<string, string> = {
  fill: 'fill',
  stroke: 'stroke',
  color: 'color',
  bgcolor: 'background-color',
  'stop-color': 'stop-color',
  'flood-color': 'flood-color',
  'lighting-color': 'lighting-color',
  'font-size': 'font-size',
};

const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

/** A character reference blanked to the one character it may be, so that the rest stays at its place. */
const plain = (text: string): string =>
  text.replace(/&(quot|apos|#39|#34|amp);/g, (m, name: string) =>
    (name === 'quot' || name === '#34' ? '"' : name === 'amp' ? '&' : "'").padEnd(m.length),
  );

export function markupOf(text: string): MarkupPiece[] {
  const pieces: MarkupPiece[] = [];
  let scaled = false;
  for (let i = text.indexOf('<'); i >= 0; i = text.indexOf('<', i)) {
    if (text.startsWith('<!--', i)) {
      const close = text.indexOf('-->', i + 4);
      i = close < 0 ? text.length : close + 3;
      continue;
    }
    const tag = /^<([a-z][^\s/>"'<]*)/i.exec(text.slice(i, i + 80))?.[1]?.toLowerCase();
    if (!tag) {
      if (/^<\/svg/i.test(text.slice(i, i + 5))) scaled = false;
      i += 1;
      continue;
    }
    const from = i + 1 + tag.length;
    const end = afterTag(text, from);
    let type = '';
    if (tag === 'svg') scaled = hasOwnUnits(text.slice(from, end));
    for (const m of text.slice(from, end).matchAll(ATTRIBUTE)) {
      const value = m[2] ?? m[3] ?? m[4];
      if (value === undefined) continue;
      const name = m[1]!.toLowerCase();
      const at = from + m.index + m[0].length - value.length - (m[4] === undefined ? 1 : 0);
      if (name === 'type') type = value.toLowerCase();
      if (name === 'style') pieces.push({ kind: 'style', name, text: plain(value), at, scaled });
      else if (Object.hasOwn(LOOK_ATTRIBUTES, name))
        pieces.push({ kind: 'attribute', name, text: value, at, scaled });
    }
    i = end;
    if (tag !== 'style' && tag !== 'script') continue;
    const close = text.slice(end).search(new RegExp(`</${tag}`, 'i'));
    const stop = close < 0 ? text.length : end + close;
    pieces.push({
      kind: tag === 'style' ? 'sheet' : 'script',
      name: type,
      text: text.slice(end, stop),
      at: end,
      scaled,
    });
    i = stop;
  }
  return pieces;
}

/** Whether an <svg> counts in other units than pixels: its `viewBox` is not as wide as its `width` says, or, with no
    width in pixels, is not of a screen's size (a drawing in metres or millimetres). */
function hasOwnUnits(attributes: string): boolean {
  const given = (name: string): string =>
    new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)`, 'i').exec(attributes)?.[1] ?? '';
  const wide = Number(
    given('viewBox')
      .trim()
      .split(/[\s,]+/)[2],
  );
  if (!wide) return false;
  const width = /^\s*([\d.]+)(px)?\s*$/.exec(given('width'))?.[1];
  return width ? Math.abs(Number(width) / wide - 1) > 0.01 : wide < 100 || wide > 4000;
}

/** After the `>` that ends a tag; quotes hide one. */
function afterTag(text: string, from: number): number {
  for (let i = from; i < text.length; i += 1) {
    const c = text[i];
    if (c === '>') return i + 1;
    if ((c === '"' || c === "'") && /=\s*$/.test(text.slice(Math.max(from, i - 8), i))) {
      const close = text.indexOf(c, i + 1);
      if (close < 0) return text.length;
      i = close;
    }
  }
  return text.length;
}
