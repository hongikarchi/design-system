import type { Declared, Group, Value } from '../../../contracts/operations.ts';
import { readCss, splitSelectors, type Declaration, type Sheet } from './css.ts';
import { readText } from './files.ts';
import type { ProjectLayout } from './layout.ts';

/* A project's values (docs/SPEC.md, "Values and parts"): the custom properties its value files declare. */

/** One value file as it is on disk. */
export interface ValueFile {
  file: string;
  text: string;
  sheet: Sheet;
}
/** A declaration with the file it stands in. */
export interface Found extends Declaration {
  file: string;
}
/** A value with the declarations behind it: what a write changes. */
export interface ReadValue extends Value {
  /** Every `:root` declaration; the last one holds. */
  atRoot: Found[];
  /** Every other declaration, by theme; the last one of each holds. */
  atThemes: Map<string, Found[]>;
}

export const readValueFiles = (project: ProjectLayout): ValueFile[] =>
  project.valueFiles.map((file) => {
    const text = readText(project.root, file) ?? '';
    return { file, text, sheet: readCss(text, file) };
  });

/** The values a text refers to with `var(--…)`, in order, each once. */
export const refsOf = (text: string): string[] => [
  ...new Set([...text.matchAll(/var\(\s*(--[^\s,)]+)/g)].map((m) => m[1]!)),
];

const NAMED: Record<string, Group> = {
  color: 'color',
  type: 'type',
  font: 'type',
  space: 'space',
  radius: 'radius',
  line: 'line',
};
/** The group the first telling word of a name gives, or null when none does. */
export function groupOfName(name: string): Group | null {
  for (const word of name.replace(/^--/, '').split('-'))
    if (Object.hasOwn(NAMED, word)) return NAMED[word]!;
  return null;
}

const COLOR_FUNCTION =
  /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|device-cmyk)\(/i;
const LENGTH = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?(%|[a-z]+)$/i;
const NOT_LENGTH = /(ms|s|deg|grad|rad|turn|hz|khz|dpi|dpcm|dppx|fr)$/i;

/** Whether a literal is a colour. */
export const isColor = (value: string): boolean =>
  /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value) ||
  COLOR_FUNCTION.test(value) ||
  COLOR_NAMES.has(value.toLowerCase());

/** Whether a literal is a length or a percentage, or works one out. */
export const isLength = (value: string): boolean =>
  value === '0' ||
  (LENGTH.test(value) && !NOT_LENGTH.test(value)) ||
  /^(calc|min|max|clamp)\(/i.test(value);

/** The group of a value: what its name says, else the form of what it comes to. */
export const groupOf = (name: string, resolved: string): Group =>
  groupOfName(name) ?? (isColor(resolved) ? 'color' : isLength(resolved) ? 'space' : 'other');

/** Follows every reference of a value. `declared` gives what a name stands for. A reference to nothing without a
    fallback, or to itself, stays as written. */
export function resolve(
  value: string,
  declared: (name: string) => string | undefined,
  through: readonly string[] = [],
): string {
  let out = '';
  for (let i = 0; i < value.length;) {
    const start = value.indexOf('var(', i);
    if (start < 0 || /[\w-]/.test(value[start - 1] ?? '')) {
      const to = start < 0 ? value.length : start + 4;
      out += value.slice(i, to);
      i = to;
      continue;
    }
    let end = start + 4;
    for (let depth = 1; end < value.length && depth; end += 1)
      depth += value[end] === '(' ? 1 : value[end] === ')' ? -1 : 0;
    const inside = value.slice(start + 4, end - 1);
    const comma = inside.indexOf(',');
    const name = (comma < 0 ? inside : inside.slice(0, comma)).trim();
    const to = through.includes(name) ? undefined : declared(name);
    out += value.slice(i, start);
    if (to !== undefined) out += resolve(to, declared, [...through, name]);
    else if (comma >= 0) out += resolve(inside.slice(comma + 1).trim(), declared, through);
    else out += value.slice(start, end);
    i = end;
  }
  return out;
}

/** The short name of a theme: what its selectors all set an attribute to (`:root[data-theme='dark'],
    :root[data-mode='dark']` is `dark`); null when they do not agree on one. */
function shortName(selector: string): string | null {
  const names = splitSelectors(selector).map((one) =>
    /^(?::root|html)?\[[\w-]+=(?:"([^"]+)"|'([^']+)'|([\w-]+))\]$/.exec(one),
  );
  const first = names[0]?.slice(1).find(Boolean);
  return first && names.every((m) => m?.slice(1).find(Boolean) === first) ? first : null;
}

/** The name of every theme, by its selector: the short one, or the selector itself when there is no short one or two
    selectors would share it. */
function themeNames(selectors: Iterable<string>): Map<string, string> {
  const all = [...new Set(selectors)];
  const short = new Map(all.map((selector) => [selector, shortName(selector)]));
  const count = (name: string | null): number => all.filter((s) => short.get(s) === name).length;
  return new Map(
    all.map((selector) => {
      const name = short.get(selector)!;
      return [selector, name && count(name) === 1 ? name : selector];
    }),
  );
}

/** Every value of a project, in the order its files declare them. */
export function readValues(files: ValueFile[]): ReadValue[] {
  const found = files.flatMap(({ file, sheet }) =>
    sheet.declarations.map((d): Found => ({ ...d, file })),
  );
  const names = themeNames(found.filter((d) => !d.isRoot).map((d) => d.selector));
  const byName = new Map<string, { root: Found[]; themes: Map<string, Found[]> }>();
  for (const d of found) {
    const value = byName.get(d.name) ?? { root: [], themes: new Map<string, Found[]>() };
    byName.set(d.name, value);
    if (d.isRoot) value.root.push(d);
    else {
      const theme = names.get(d.selector)!;
      value.themes.set(theme, [...(value.themes.get(theme) ?? []), d]);
    }
  }
  const atRoot = (name: string): string | undefined => byName.get(name)?.root.at(-1)?.value;
  const declaredIn = (theme: string) => (name: string) =>
    byName.get(name)?.themes.get(theme)?.at(-1)?.value ?? atRoot(name);
  return [...byName].map(([name, value]): ReadValue => {
    const root = value.root.at(-1);
    const themes = Object.fromEntries(
      [...value.themes].map(([theme, all]): [string, Declared] => {
        const d = all.at(-1)!;
        const resolved = resolve(d.value, declaredIn(theme), [name]);
        return [theme, { value: d.value, resolved, file: d.file, line: d.line }];
      }),
    );
    const resolved = root ? resolve(root.value, atRoot, [name]) : null;
    const first = Object.values(themes)[0];
    return {
      name,
      group: groupOf(name, resolved ?? first!.resolved),
      value: root?.value ?? null,
      resolved,
      refs: root ? refsOf(root.value) : [],
      file: root?.file ?? first!.file,
      line: root?.line ?? first!.line,
      themes,
      atRoot: value.root,
      atThemes: value.themes,
    };
  });
}

/** A value as `list_values` gives it. */
export function toValue({ atRoot: _root, atThemes: _themes, ...value }: ReadValue): Value {
  return value;
}

/** The values that change when the named ones do, through references to the end, themes included; not the named ones. */
export function changedWith(values: ReadValue[], names: string[]): string[] {
  const reached = new Set(names);
  for (let grew = true; grew;) {
    grew = false;
    for (const value of values) {
      if (reached.has(value.name)) continue;
      const written = [...value.atRoot.slice(-1), ...[...value.atThemes.values()].flat()];
      if (!written.some((d) => refsOf(d.value).some((ref) => reached.has(ref)))) continue;
      reached.add(value.name);
      grew = true;
    }
  }
  return [...reached].filter((name) => !names.includes(name));
}

/** The colour names of CSS. */
const COLOR_NAMES = new Set(
  (
    'transparent currentcolor aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue ' +
    'blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue ' +
    'darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid ' +
    'darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink ' +
    'deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold ' +
    'goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush ' +
    'lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey ' +
    'lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime ' +
    'limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen ' +
    'mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin ' +
    'navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise ' +
    'palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue ' +
    'saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow ' +
    'springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
  ).split(' '),
);
