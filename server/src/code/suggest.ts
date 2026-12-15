import type { CodeUse as Use, CodeValue } from '../../../contracts/operations.ts';
import type { CodeEntry } from './code-values.ts';

/* What list_code_values adds to the literals it finds (docs/SPEC.md, "Building a design system back from code"): how
   each is used, its near-identical entries put with it, and a name to keep it under. Nothing is merged here. */

/** An entry is put under another used at least this often, */
const NEAR_HOST = 5;
/** and at least this many times as often as it, */
const NEAR_TIMES = 2;
/** when the two colours are this close in CIELAB (ΔE 1976), */
const NEAR_COLOR = 3;
/** or the two sizes of the same unit this close. */
const NEAR_SIZE = 1;
/** A colour of more chroma than this is a point colour, whatever it is used for. */
const ACCENT_CHROMA = 20;

/** The role of a property, by its CSS name. */
export function useOf(property: string): Use | null {
  if (property === 'font-size' || property === 'font') return 'type';
  if (/^padding/.test(property)) return 'inner';
  if (/^margin/.test(property)) return 'outer';
  if (/gap$/.test(property)) return 'gap';
  if (/^(background|fill)/.test(property)) return 'ground';
  if (/^(border|outline|stroke|column-rule|text-decoration)/.test(property)) return 'line';
  if (/color$/.test(property)) return 'text';
  return null;
}

/** A colour's CIELAB, from its key (`#rrggbb`); null for one that is not opaque. */
export function labOf(key: string): [number, number, number] | null {
  if (!/^#[\da-f]{6}$/.test(key)) return null;
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(key.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** How far apart two entries of one kind are, or null when they are not to be compared. */
function distance(a: CodeEntry, b: CodeEntry): number | null {
  if (a.kind === 'color') {
    const [x, y] = [labOf(a.key), labOf(b.key)];
    return x && y ? Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) : null;
  }
  const [x, y] = [/^(-?[\d.]+)([a-z%]+)$/.exec(a.key), /^(-?[\d.]+)([a-z%]+)$/.exec(b.key)];
  return x && y && x[2] === y[2] ? Math.abs(Number(x[1]) - Number(y[1])) : null;
}

const counted = (uses: { property: string }[]): CodeValue['use'] => {
  const use: CodeValue['use'] = {};
  for (const { property } of uses) {
    const role = useOf(property);
    if (role) use[role] = (use[role] ?? 0) + 1;
  }
  return use;
};

/** A size's name: its number, with its unit unless it is px (`--type-16`, `--space-1-5rem`). */
const sizeName = (kind: 'type' | 'space', key: string): string =>
  `--${kind}-` +
  key
    .replace(/px$/, '')
    .replace(/%/g, 'pct')
    .replace(/[^\w]+/g, '-')
    .replace(/^-|-$/g, '');

/** The names of the colours, by their most common use and their lightness among the colours of that use. */
function colorNames(
  colors: { entry: CodeEntry; use: CodeValue['use'] }[],
  names = new Map<CodeEntry, string>(),
): Map<CodeEntry, string> {
  const taken = new Set(names.values());
  const bucket = (one: (typeof colors)[number]): 'accent' | 'ink' | 'ground' | 'line' => {
    const lab = labOf(one.entry.key.slice(0, 7));
    if (lab && Math.hypot(lab[1], lab[2]) > ACCENT_CHROMA) return 'accent';
    const { text = 0, ground = 0, line = 0 } = one.use;
    if (ground > text && ground >= line) return 'ground';
    if (line > text && line > ground) return 'line';
    return 'ink';
  };
  const light = (entry: CodeEntry): number => labOf(entry.key.slice(0, 7))?.[0] ?? 50;
  const order = {
    ink: (a: CodeEntry, b: CodeEntry) => light(a) - light(b),
    ground: (a: CodeEntry, b: CodeEntry) => light(b) - light(a),
    line: (a: CodeEntry, b: CodeEntry) => b.uses.length - a.uses.length,
    accent: (a: CodeEntry, b: CodeEntry) => b.uses.length - a.uses.length,
  };
  for (const name of ['ink', 'ground', 'line', 'accent'] as const) {
    const these = colors
      .filter((one) => bucket(one) === name)
      .map((one) => one.entry)
      .sort(order[name]);
    let n = 0;
    for (const entry of these) {
      let given: string;
      do given = `--color-${name}${n++ ? `-${n}` : ''}`;
      while (taken.has(given));
      taken.add(given);
      names.set(entry, given);
    }
  }
  return names;
}

/** The entries as list_code_values gives them. */
export function suggest(entries: CodeEntry[]): CodeValue[] {
  const near = new Map<CodeEntry, CodeEntry[]>();
  const under = new Set<CodeEntry>();
  // the most used first: an entry joins the closest host found among those used more
  const byUse = [...entries].sort((a, b) => b.uses.length - a.uses.length);
  for (const entry of byUse) {
    if (entry.in_script) continue;
    let host: CodeEntry | undefined;
    let best = Infinity;
    for (const other of byUse) {
      if (other === entry || other.kind !== entry.kind || other.in_script || under.has(other))
        continue;
      if (other.uses.length < NEAR_HOST || other.uses.length < NEAR_TIMES * entry.uses.length)
        continue;
      const d = distance(entry, other);
      const limit = entry.kind === 'color' ? NEAR_COLOR : NEAR_SIZE;
      if (d !== null && d <= limit && d < best) [host, best] = [other, d];
    }
    if (!host || near.has(entry)) continue;
    under.add(entry);
    near.set(host, [...(near.get(host) ?? []), entry]);
  }
  const uses = new Map(entries.map((entry) => [entry, counted(entry.uses)]));
  const colorsOf = (shown: boolean) =>
    entries
      .filter((e) => e.kind === 'color' && under.has(e) !== shown)
      .map((entry) => ({ entry, use: uses.get(entry)! }));
  // the entries shown on their own take the first names; their near ones the next
  const colors = colorNames(colorsOf(false), colorNames(colorsOf(true)));
  const shown = (entry: CodeEntry): CodeValue => ({
    kind: entry.kind,
    value: entry.value,
    where: entry.uses.map((use) => `${use.file}:${use.line}`),
    ...(entry.in_script ? { in_script: true as const } : {}),
    use: uses.get(entry)!,
    name: entry.kind === 'color' ? colors.get(entry)! : sizeName(entry.kind, entry.key),
    ...(near.has(entry) ? { near: near.get(entry)!.map(shown) } : {}),
  });
  return entries.filter((entry) => !under.has(entry)).map(shown);
}
