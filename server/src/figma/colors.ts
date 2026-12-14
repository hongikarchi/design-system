import { literalsOf } from '../code/literals.ts';

/* A CSS colour as Figma holds one: red, green, blue and opacity, each a whole number of 255. */

/** Red, green and blue from 0 to 255 and the opacity from 0 to 1, not rounded. */
type Color = [r: number, g: number, b: number, a: number];

const two = (n: number): string =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, '0');

/** `#rrggbb`, or `#rrggbbaa` when it is not opaque; null for a text that is no colour, or one that only a browser can
    work out (`currentcolor`, `lab()`, a mix in another space than sRGB). */
export function hexOf(css: string): string | null {
  const color = read(css.trim());
  if (!color) return null;
  const alpha = two(color[3] * 255);
  return '#' + color.slice(0, 3).map(two).join('') + (alpha === 'ff' ? '' : alpha);
}

function read(css: string): Color | null {
  if (/^transparent$/i.test(css)) return [0, 0, 0, 0];
  const [literal, ...more] = literalsOf('color', css);
  if (literal && !more.length && literal.at === 0 && literal.text.length === css.length) {
    const n = (at: number): number => parseInt(literal.key.slice(at, at + 2), 16);
    // the opacity as it is written, where it is: a mix goes on working with it before anything is rounded
    const said = /^[a-z]+\(.*[,/]\s*([\d.]+)(%?)\s*\)$/i.exec(css);
    const alpha = literal.key.length > 7 ? n(7) / 255 : 1;
    const exact = said && alpha < 1 ? Number(said[1]) / (said[2] ? 100 : 1) : alpha;
    return [n(1), n(3), n(5), exact];
  }
  const called = /^([\w-]+)\(([\s\S]*)\)$/.exec(css);
  if (!called) return null;
  const [, name, inside] = called;
  if (/^color-mix$/i.test(name!)) return mix(inside!);
  if (/^ok(lab|lch)$/i.test(name!)) return ok(name!.toLowerCase(), inside!);
  return null;
}

/** The pieces of a list, split at the commas outside brackets. */
const pieces = (text: string): string[] =>
  (text.match(/(?:\([^()]*(?:\([^()]*\)[^()]*)*\)|[^,(])+/g) ?? []).map((one) => one.trim());

/** `in srgb, <colour> <share>, <colour> <share>`, as CSS mixes: by opacity, and with shares that do not fill the whole
    making the result more transparent. */
function mix(inside: string): Color | null {
  const [space, ...given] = pieces(inside);
  if (!/^in\s+srgb$/i.test(space ?? '') || given.length !== 2) return null;
  const parts = given.map((one) => {
    const share = /(?:^|\s)([\d.]+)%(?:\s|$)/.exec(one);
    return {
      color: read(
        share ? (one.slice(0, share.index) + one.slice(share.index + share[0].length)).trim() : one,
      ),
      share: share ? Number(share[1]) / 100 : null,
    };
  });
  const [one, other] = parts as [(typeof parts)[0], (typeof parts)[0]];
  if (!one.color || !other.color) return null;
  let p = one.share ?? (other.share === null ? 0.5 : 1 - other.share);
  let q = other.share ?? 1 - p;
  const sum = p + q;
  if (!sum) return null;
  [p, q] = [p / sum, q / sum];
  const alpha = one.color[3] * p + other.color[3] * q;
  const channel = (i: 0 | 1 | 2): number =>
    alpha ? (one.color![i] * one.color![3] * p + other.color![i] * other.color![3] * q) / alpha : 0;
  return [channel(0), channel(1), channel(2), alpha * Math.min(1, sum)];
}

/** `oklab()` and `oklch()`: the matrices of CSS Color 4. A colour outside sRGB takes the nearest channel values. */
function ok(name: string, inside: string): Color | null {
  const given = inside.trim().split(/\s*\/\s*|\s+/);
  const n = given.map((one) => /^([+-]?(?:\d+\.?\d*|\.\d+))(%|deg)?$/.exec(one));
  if (n.length < 3 || n.length > 4 || n.includes(null)) return null;
  const value = (i: number, whole: number): number =>
    n[i]![2] === '%' ? (Number(n[i]![1]) / 100) * whole : Number(n[i]![1]);
  const L = value(0, 1);
  let a = value(1, 0.4);
  let b = value(2, 0.4);
  if (name === 'oklch') {
    const turn = (Number(n[2]![1]) * Math.PI) / 180;
    [a, b] = [a * Math.cos(turn), a * Math.sin(turn)];
  }
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const gamma = (x: number): number =>
    255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  return [
    gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    n[3] ? Math.min(1, value(3, 1)) : 1,
  ];
}
