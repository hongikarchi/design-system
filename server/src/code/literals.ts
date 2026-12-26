import type { CodeValue } from '../../../contracts/operations.ts';
import { NAMED_COLORS } from '../project/color-names.ts';

/* The literal colours, type sizes and spacings of one declaration, and when two of them are the same
   (docs/SPEC.md, "Building a design system back from code"). */

/** Stands for a piece of a text that is only known when the code runs (`${…}`, `#{…}`): never part of a literal. */
export const HOLE = '';

export interface Literal {
  kind: CodeValue['kind'];
  /** The same for every writing of the same colour or size. */
  key: string;
  /** As written. */
  text: string;
  /** Where it starts in the declaration's value. */
  at: number;
}
/** A literal of a file, `at` its place there. */
export interface FileLiteral extends Literal {
  line: number;
  /** Found in a script outside every style. */
  loose: boolean;
  /** The variable it is the value of, for a size that counts only if type is set in that variable. */
  variable?: string;
  /** The property it stands in, in lower case. */
  property: string;
  /** Written as an attribute of HTML or SVG (`fill="#fff"`), which takes no `var()`. */
  attribute: boolean;
}
/** One use of a literal, where it is written in the file as git has it. */
export interface CodeUse extends Omit<FileLiteral, 'variable' | 'key' | 'kind'> {
  file: string;
  built: boolean;
}
/** An entry of `list_code_values` with each of its uses. */
export interface CodeEntry {
  kind: CodeValue['kind'];
  key: string;
  value: string;
  uses: CodeUse[];
  in_script: boolean;
}

const TYPE = /^(font-size|font)$/;
const SPACE =
  /^((margin|padding)(-(top|right|bottom|left|block|inline)(-(start|end))?)?|(grid-)?((row|column)-)?gap)$/;
/** The properties a colour name is read in; anywhere else `red` may be the name of something. */
const COLORED =
  /^(.+-)?color$|^(background|border|outline|column-rule|text-decoration|text-emphasis)(-(top|right|bottom|left|block|inline|image))?(-(start|end))?$|^((.+-)?(box|text)-shadow|fill|stroke|filter|backdrop-filter|border-image(-source)?|mask(-image)?)$/;

/** Every literal of a declaration. `property` is its CSS name, in lower case. */
export function literalsOf(property: string, value: string): Literal[] {
  const name = property.replace(/^-(webkit|moz|ms|o)-/, '');
  return [
    ...colorsOf(name, value),
    ...(TYPE.test(name) ? sizesOf('type', value, name === 'font') : []),
    ...(SPACE.test(name) ? sizesOf('space', value, false) : []),
  ];
}

/** The type size a variable would give, if it is used for one; `sizeNames` says which are. */
export const sizeOfVariable = (value: string): Literal[] => sizesOf('type', value, true);

/** The variables a `font-size` or the size of a `font` is taken from. */
export function sizeNames(property: string, value: string): string[] {
  if (!TYPE.test(property)) return [];
  return variablesIn(property === 'font' ? value.split('/')[0]! : value);
}
export const variablesIn = (value: string): string[] =>
  (value.match(/(?<=var\(\s*)--[\w-]+|\$[\w-]+/g) ?? []).map((name) => name.toLowerCase());

const WORD = /[\w$@.\-\u0080-￿]/;

function colorsOf(property: string, value: string): Literal[] {
  const found: Literal[] = [];
  const add = (key: string | undefined, from: number, to: number): boolean => {
    if (!key) return false;
    const text = value.slice(from, to).replace(/\s+/g, ' ');
    found.push({ kind: 'color', key, text, at: from });
    return true;
  };
  const named = COLORED.test(property);
  // a custom property or an SCSS variable may hold anything: a name counts only as the whole of it
  const whole = /^(--|\$)/.test(property);
  const alone = value.replace(/!\s*[a-z]+/gi, '').trim();

  for (let i = 0; i < value.length;) {
    const c = value[i]!;
    if (c === '"' || c === "'") i = afterString(value, i);
    else if (c === '#') {
      const end = afterWord(value, i + 1);
      add(hexKey(value.slice(i + 1, end)), i, end);
      i = end;
    } else if (WORD.test(c)) {
      const end = afterWord(value, i);
      const word = value.slice(i, end).toLowerCase();
      if (value[end] !== '(') {
        if (named || (whole && alone.toLowerCase() === word))
          if (value[end] !== ':') add(NAMED_COLORS.get(word), i, end);
        i = end;
      } else if (word === 'url' && !/^\s*["']/.test(value.slice(end + 1))) {
        const close = value.indexOf(')', end);
        i = close < 0 ? value.length : close + 1;
      } else if (/^(rgb|hsl)a?$/.test(word)) {
        const close = afterBracket(value, end);
        // one with a variable in it is no literal, but a colour inside it may be: `rgba(#fff, 0.5)` in SCSS
        i = add(functionKey(word, value.slice(end + 1, close - 1)), i, close) ? close : end + 1;
      } else i = end + 1;
    } else i += 1;
  }
  return found;
}

/** The sizes of a value, one per length it lists; of a `font` shorthand only the first, its size. */
function sizesOf(kind: 'type' | 'space', value: string, font: boolean): Literal[] {
  const found: Literal[] = [];
  for (let i = 0; i < value.length;) {
    const c = value[i]!;
    if (c === '"' || c === "'") {
      if (font) break; // the family: the size stands before it
      i = afterString(value, i);
    } else if (/[\s,/]/.test(c)) i += 1;
    else {
      const from = i;
      while (i < value.length && !/[\s,/"']/.test(value[i]!))
        i = value[i] === '(' ? afterBracket(value, i) : i + 1;
      const text = value.slice(from, i);
      const key = sizeKey(text);
      if (!key) continue;
      found.push({ kind, key, text: text.replace(/\s+/g, ' '), at: from });
      if (font) break;
    }
  }
  return found;
}

const hex = (n: number): string =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, '0');
const colorKey = (channels: number[], alpha: number): string => {
  const a = hex(alpha * 255);
  return '#' + channels.map(hex).join('') + (a === 'ff' ? '' : a);
};

function hexKey(digits: string): string | undefined {
  if (!/^([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(digits)) return undefined;
  const long = digits.length < 6 ? digits.replace(/./g, '$&$&') : digits;
  return '#' + long.toLowerCase().replace(/^(.{6})ff$/, '$1');
}

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`;
const CHANNEL = new RegExp(`^(${NUMBER})(%|deg|grad|rad|turn)?$`, 'i');
const TURN: Record<string, number> = { deg: 360, grad: 400, rad: 2 * Math.PI, turn: 1 };

/** The colour `rgb()` or `hsl()` gives, or undefined when its arguments are not all numbers. */
function functionKey(name: string, inside: string): string | undefined {
  const given = inside.trim().split(/\s*[,/]\s*|\s+/);
  const read = given.map((one) => CHANNEL.exec(one));
  if (read.length < 3 || read.length > 4 || read.includes(null)) return undefined;
  const [first, second, third, last] = read.map((m) => ({
    n: Number(m![1]),
    unit: m![2]?.toLowerCase() ?? '',
  }));
  const alpha = last ? Math.min(1, Math.max(0, last.unit === '%' ? last.n / 100 : last.n)) : 1;
  if (name.startsWith('rgb')) {
    const channels = [first!, second!, third!];
    if (channels.some(({ unit }) => unit && unit !== '%')) return undefined;
    return colorKey(
      channels.map(({ n, unit }) => (unit ? (n / 100) * 255 : n)),
      alpha,
    );
  }
  if (first!.unit === '%') return undefined;
  const turn = first!.n / TURN[first!.unit || 'deg']!;
  const hue = (turn - Math.floor(turn)) * 12;
  const [s, l] = [second!, third!].map(({ n }) => Math.min(100, Math.max(0, n)) / 100);
  const channel = (n: number): number => {
    const k = (n + hue) % 12;
    return 255 * (l! - s! * Math.min(l!, 1 - l!) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return colorKey([channel(0), channel(8), channel(4)], alpha);
}

const SIZE = new RegExp(`^(${NUMBER})([a-z]+|%)$`, 'i');
const LENGTH_UNIT =
  /^(px|pt|pc|in|cm|mm|q|r?(em|ex|ch|cap|ic|lh)|[sld]?v([wh]|min|max|i|b)|cq([whib]|min|max)|%)$/;
/** The units that are a fixed number of pixels. `rem` is not one: it follows the page's own type size. */
const IN_PX: Record<string, number> = {
  px: 1,
  pt: 96 / 72,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
  q: 96 / 101.6,
};

const MATH = /^(calc|min|max|clamp)\(/i;

/** A length, a percentage, or a `calc()`, `min()`, `max()` or `clamp()` of nothing but those. Zero is none. */
function sizeKey(text: string): string | undefined {
  const one = SIZE.exec(text);
  if (one) {
    const unit = one[2]!.toLowerCase();
    const n = Number(one[1]);
    if (!n || !LENGTH_UNIT.test(unit)) return undefined;
    return unit in IN_PX ? `${round(n * IN_PX[unit]!)}px` : `${round(n)}${unit}`;
  }
  if (!MATH.test(text) || /[$@#\uE000]/.test(text)) return undefined;
  const functions = text.match(/[a-z][\w-]*(?=\()/gi) ?? [];
  if (functions.some((name) => !MATH.test(name + '('))) return undefined;
  return text.toLowerCase().replace(/\s+/g, '');
}
const round = (n: number): number => Math.round(n * 1e4) / 1e4;

function afterWord(text: string, at: number): number {
  let end = at;
  while (end < text.length && WORD.test(text[end]!)) end += 1;
  return end;
}
export function afterString(text: string, at: number): number {
  for (let i = at + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === text[at]) return i + 1;
  }
  return text.length;
}
/** After the bracket that closes the one at `at`, or the end of the text. */
function afterBracket(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i += 1) {
    if (text[i] === '(') depth += 1;
    else if (text[i] === ')' && (depth -= 1) === 0) return i + 1;
  }
  return text.length;
}
