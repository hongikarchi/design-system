import type { Declared, Group, Value } from '../../../contracts/operations.ts';
import { NAMED_COLORS } from './color-names.ts';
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

/** How many references and fallbacks are followed one inside the other. */
const DEEPEST = 100;
/** How many characters a value takes in again of values it took in before: what each uses twice doubles at every step. */
const REPEATED = 20_000;
/** How many characters all the values of a project come to together. */
const ALL_RESOLVED = 20_000_000;
/** How many references are followed for all the values of a project together: five times what 10,000 values with five
    references each, under four themes, take. A long one counts for more (`LONG`). */
const ALL_FOLLOWED = 1_000_000;
/** For every so many characters of its text a reference counts once more: it is read to its closing bracket, also through
    a fallback that is not used. So does the text it takes in, which is copied. */
const LONG = 200;

/** Follows every reference of a value. `declared` gives what a name stands for. A reference to nothing without a
    fallback, or to itself, stays as written. Null when the value goes deeper or grows longer than any that a person
    writes, or when no reference is left to follow: `left` is counted down, for all the values it is given with. */
export const resolve = (
  value: string,
  declared: (name: string) => string | undefined,
  through: readonly string[],
  left = { references: ALL_FOLLOWED },
): string | null =>
  follow(value, declared, through, DEEPEST, { names: new Set(), repeated: 0, left });

/** A value with its references followed, or null past a limit. `taken` is what it took in so far. */
function follow(
  value: string,
  declared: (name: string) => string | undefined,
  through: readonly string[],
  deeper: number,
  taken: { names: Set<string>; repeated: number; left: { references: number } },
): string | null {
  if (!deeper) return null;
  let out = '';
  for (let i = 0; i < value.length;) {
    const start = value.indexOf('var(', i);
    if (start < 0 || /[\w-]/.test(value[start - 1] ?? '')) {
      const to = start < 0 ? value.length : start + 4;
      out += value.slice(i, to);
      i = to;
      continue;
    }
    if (taken.left.references <= 0) return null;
    let end = start + 4;
    for (let depth = 1; end < value.length && depth; end += 1)
      depth += value[end] === '(' ? 1 : value[end] === ')' ? -1 : 0;
    // also one that leads nowhere, or in a value that goes past another limit: each takes its time
    taken.left.references -= 1 + Math.floor((end - start) / LONG);
    const inside = value.slice(start + 4, end - 1);
    const comma = inside.indexOf(',');
    const name = (comma < 0 ? inside : inside.slice(0, comma)).trim();
    const to = through.includes(name) ? undefined : declared(name);
    out += value.slice(i, start);
    let part: string | null = value.slice(start, end);
    if (to !== undefined) {
      taken.left.references -= Math.floor(to.length / LONG);
      if (taken.names.has(name)) taken.repeated += to.length + 1; // an empty one takes its time too
      taken.names.add(name);
      if (taken.repeated > REPEATED) return null;
      part = follow(to, declared, [...through, name], deeper - 1, taken);
    } else if (comma >= 0)
      part = follow(inside.slice(comma + 1).trim(), declared, through, deeper - 1, taken);
    if (part === null) return null;
    out += part;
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
  const short = new Map([...new Set(selectors)].map((selector) => [selector, shortName(selector)]));
  const many = new Map<string | null, number>();
  for (const name of short.values()) many.set(name, (many.get(name) ?? 0) + 1);
  return new Map(
    [...short].map(([selector, name]) => [
      selector,
      name && many.get(name) === 1 ? name : selector,
    ]),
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
  let room = ALL_RESOLVED;
  const left = { references: ALL_FOLLOWED };
  const comesTo = (
    value: string,
    declared: (name: string) => string | undefined,
    name: string,
  ): string => {
    const resolved = resolve(value, declared, [name], left) ?? value;
    if (resolved.length > room) return value;
    room -= resolved.length;
    return resolved;
  };
  const atRoot = (name: string): string | undefined => byName.get(name)?.root.at(-1)?.value;
  const declaredIn = (theme: string) => (name: string) =>
    byName.get(name)?.themes.get(theme)?.at(-1)?.value ?? atRoot(name);
  return [...byName].map(([name, value]): ReadValue => {
    const root = value.root.at(-1);
    const themes = Object.fromEntries(
      [...value.themes].map(([theme, all]): [string, Declared] => {
        const d = all.at(-1)!;
        const resolved = comesTo(d.value, declaredIn(theme), name);
        return [theme, { value: d.value, resolved, file: d.file, line: d.line }];
      }),
    );
    const resolved = root ? comesTo(root.value, atRoot, name) : null;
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
  /** Where the values that refer to a name stand in the list. */
  const users = new Map<string, number[]>();
  for (const [at, value] of values.entries()) {
    const written = [...value.atRoot.slice(-1), ...[...value.atThemes.values()].flat()];
    for (const ref of new Set(written.flatMap((d) => refsOf(d.value)))) {
      const all = users.get(ref);
      if (all) all.push(at);
      else users.set(ref, [at]);
    }
  }
  const reached = new Set(names);
  const also: string[][] = [];
  // round by round, each in the order of the list: a value that stands before the one it refers to is of the next round
  let next = names.flatMap((name) => users.get(name) ?? []);
  while (next.length) {
    const now = next;
    next = [];
    const round: number[] = [];
    // grows while it is walked
    for (const at of now) {
      const { name } = values[at]!;
      if (reached.has(name)) continue;
      reached.add(name);
      round.push(at);
      for (const user of users.get(name) ?? []) (user > at ? now : next).push(user);
    }
    also.push(round.sort((a, b) => a - b).map((at) => values[at]!.name));
  }
  return also.flat();
}

/** The colour names of CSS, with the two words that stand where a colour does. */
const COLOR_NAMES = new Set(['transparent', 'currentcolor', ...NAMED_COLORS.keys()]);
