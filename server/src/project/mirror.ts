import { applyEdits, type Edit } from './edit-css.ts';

/* The mirror of the values for code, `src/tokens/tokens.ts` in the web template's shape (docs/SPEC.md, "The tokens.ts
   mirror"): `export const tokens = { … }` whose leaves are texts and numbers. Anything else is not this shape and is
   left alone. Read and changed as text, so that what is not changed stays as it is. */

interface Leaf {
  kind: 'leaf';
  start: number;
  end: number;
}
interface Branch {
  kind: 'branch';
  /** After `{`, and at `}`. */
  start: number;
  end: number;
  entries: Entry[];
}
interface Entry {
  key: string;
  /** From the key to after the value; the comma is not in it. */
  start: number;
  end: number;
  /** After its comma, which a comment may part from the value; `end` without one. */
  next: number;
  node: Leaf | Branch;
}

const SPACE = /(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/y;
/** The space and comments up to the end of the line, also past a comment that goes on over several. */
const REST = /(?:[^\S\n]|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*\n?/y;
const KEY = /([A-Za-z_$][\w$]*|\d+)|'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"/y;
const VALUE = /-?(?:\d+\.?\d*|\.\d+)|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`[^`$\\]*`/y;

/** Reads the object literal that starts at `at`; null when it holds anything but objects, texts and numbers. */
function readBranch(text: string, at: number): { branch: Branch; end: number } | null {
  const take = (re: RegExp): RegExpExecArray | null => {
    re.lastIndex = at;
    const m = re.exec(text);
    if (m) at = re.lastIndex;
    return m;
  };
  if (text[at] !== '{') return null;
  at += 1;
  const branch: Branch = { kind: 'branch', start: at, end: at, entries: [] };
  for (;;) {
    take(SPACE);
    if (text[at] === '}') {
      branch.end = at;
      return { branch, end: at + 1 };
    }
    const start = at;
    const key = take(KEY);
    if (!key) return null;
    take(SPACE);
    if (text[at] !== ':') return null;
    at += 1;
    take(SPACE);
    let node: Leaf | Branch;
    if (text[at] === '{') {
      const inner = readBranch(text, at);
      if (!inner) return null;
      node = inner.branch;
      at = inner.end;
    } else {
      const from = at;
      if (!take(VALUE)) return null;
      node = { kind: 'leaf', start: from, end: at };
    }
    const entry = { key: (key[1] ?? key[2] ?? key[3])!, start, end: at, next: at, node };
    branch.entries.push(entry);
    take(SPACE);
    if (text[at] === ',') entry.next = at += 1;
    else if (text[at] !== '}') return null;
  }
}

function readMirror(text: string): Branch | null {
  const head = /^export\s+const\s+tokens\s*=\s*/m.exec(text);
  return head ? (readBranch(text, head.index + head[0].length)?.branch ?? null) : null;
}

/** The value a path of keys stands for, by the template's own rule (its tokens.test.ts). */
const nameOf = (keys: string[]): string =>
  '--' + keys.map((key) => key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())).join('-');

/** Words joined as one key: in camelCase, except before a digit, where only a hyphen tells the words apart. */
const joined = (words: string[]): string =>
  words.reduce((all, word) =>
    /^[a-z]/.test(word) ? all + word[0]!.toUpperCase() + word.slice(1) : `${all}-${word}`,
  );

/** The ways a name can be a path of keys, the first one preferred: `--type-body-font-size` is `type.body.fontSize`,
    else (when `type.body` is a value itself) `type.bodyFontSize`. */
function pathsOf(name: string): string[][] {
  const words = name.slice(2).split('-');
  const [first, second, ...rest] = words;
  const paths = [
    ...(rest.length ? [[first!, second!, joined(rest)]] : []),
    ...(second ? [[first!, joined(words.slice(1))]] : []),
    ...(second ? [] : [[first!]]),
  ];
  return paths.filter((keys) => nameOf(keys) === name);
}

/** A resolved CSS value as the mirror writes it: a length in px as a number, and a text in the quotes that need the
    fewest escapes. */
export function literal(value: string): string {
  const number = value.replace(/px$/, '');
  if (String(Number(number)) === number) return number;
  const text = value.replace(/^"([^"]*)"$/, '$1'); // the template's test compares without them
  const quote = text.split("'").length > text.split('"').length ? '"' : "'";
  return quote + text.replaceAll('\\', '\\\\').replaceAll(quote, '\\' + quote) + quote;
}
const keyText = (key: string): string => (/^[A-Za-z_$][\w$]*$/.test(key) ? key : `'${key}'`);

/** Every path of keys to a leaf. */
const leaves = (branch: Branch, above: string[] = []): { keys: string[]; leaf: Leaf }[] =>
  branch.entries.flatMap(({ key, node }) =>
    node.kind === 'leaf' ? [{ keys: [...above, key], leaf: node }] : leaves(node, [...above, key]),
  );

/** The path of keys that holds a value, or null when the mirror does not have it. */
export function keysOf(text: string, name: string): string[] | null {
  const tree = readMirror(text);
  return (tree && leaves(tree).find(({ keys }) => nameOf(keys) === name)?.keys) ?? null;
}

export interface MirrorChange {
  name: string;
  /** What the value comes to; null removes it. */
  resolved: string | null;
  /** Whether to add it when the mirror does not have it. */
  add?: boolean;
}

/** The mirror with the changes made, and the names it has no place for; null when the file is not a mirror. */
export function changeMirror(
  text: string,
  changes: MirrorChange[],
): { text: string; left: string[] } | null {
  const left: string[] = [];
  let now = text;
  // The leaves of `now` by name, and the new texts of some by place. They wait: a new text moves no other leaf's key.
  let places: ReturnType<typeof placesOf> = null;
  let edits = new Map<number, Edit>();
  for (const { name, resolved, add = false } of changes) {
    places ??= placesOf(now);
    if (!places) return null;
    const found = places.get(name);
    if (found && resolved !== null) {
      const { start, end } = found.leaf;
      edits.set(start, { start, end, text: literal(resolved) });
      continue;
    }
    if (!found && (resolved === null || !add)) continue;
    now = applyEdits(now, [...edits.values()]);
    edits = new Map();
    places = null;
    const tree = readMirror(now);
    if (!tree) return null;
    const edit =
      resolved === null
        ? removeKeys(now, tree, found!.keys)
        : addKeys(now, tree, pathsOf(name), literal(resolved));
    if (edit) now = applyEdits(now, [edit]);
    else left.push(name);
  }
  return { text: applyEdits(now, [...edits.values()]), left };
}

/** The leaves of a mirror by the value each stands for, the first one of each; null when the text is not a mirror. */
function placesOf(text: string): Map<string, { keys: string[]; leaf: Leaf }> | null {
  const tree = readMirror(text);
  return (
    tree &&
    new Map(
      leaves(tree)
        .reverse()
        .map((one) => [nameOf(one.keys), one]),
    )
  );
}

function addKeys(text: string, tree: Branch, paths: string[][], value: string): Edit | null {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  for (const keys of paths) {
    let branch = tree;
    let depth = 0;
    let fits = true;
    for (; depth < keys.length; depth += 1) {
      const entry = branch.entries.find(({ key }) => key === keys[depth]);
      if (!entry) break;
      fits = entry.node.kind === 'branch' && depth < keys.length - 1;
      if (!fits) break;
      branch = entry.node as Branch;
    }
    if (!fits) continue;
    const missing = keys.slice(depth);
    const pad = '  '.repeat(depth + 1);
    const nested = missing.reduceRight((inner, key, i) => {
      const at = pad + '  '.repeat(i);
      return i === missing.length - 1
        ? `${at}${keyText(key)}: ${value},`
        : `${at}${keyText(key)}: {${eol}${inner}${eol}${at}},`;
    }, '');
    const alone = `${eol}${nested}${eol}${pad.slice(2)}`;
    const last = branch.entries.at(-1);
    if (!last) return { start: branch.start, end: branch.end, text: alone };
    // after the last entry, its comma and what is said of it on the same line
    REST.lastIndex = last.next;
    const [rest] = REST.exec(text)!;
    const end = last.next + rest.length;
    const comma = last.next > last.end ? '' : ',';
    const added = rest.endsWith('\n') ? nested + eol : alone;
    return { start: last.end, end, text: comma + text.slice(last.end, end) + added };
  }
  return null;
}

/** Takes out an entry, or the highest branch that would be left empty. */
function removeKeys(text: string, tree: Branch, keys: string[]): Edit {
  let branch = tree;
  let out: Entry | null = null;
  for (const key of keys) {
    const entry = branch.entries.find((one) => one.key === key)!;
    if (!out || branch.entries.length > 1) out = entry;
    if (entry.node.kind === 'branch') branch = entry.node;
  }
  const end = out!.next;
  const from = text.lastIndexOf('\n', out!.start - 1) + 1;
  const rest = /^[ \t]*(\/\/[^\n]*)?\r?\n/.exec(text.slice(end));
  return text.slice(from, out!.start).trim() === '' && rest
    ? { start: from, end: end + rest[0].length, text: '' }
    : { start: out!.start, end, text: '' };
}
