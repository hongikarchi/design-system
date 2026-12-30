import type { MapKind } from '../../../contracts/operations.ts';
import { withoutComments } from '../project/css.ts';
import { contentOf } from '../project/contents.ts';
import { READ, textOf } from '../project/files.ts';
import { readImports } from '../project/imports.ts';
import { readValueFiles, readValues, refsOf, type ReadValue } from '../project/values.ts';
import type { OpenPreset, PresetPart, Sent } from './presets.ts';

/* What a part of a preset needs (docs/SPEC.md, "Presets"): the parts it imports, the values they use, the values those
   refer to, and the fonts and pictures they name, each followed to the end. */

export interface Needs {
  /** The parts asked for first, then those they need. */
  parts: PresetPart[];
  values: ReadValue[];
  /** The values they use that the project has already, as the preset has them. */
  known: ReadValue[];
  /** Fonts and pictures. */
  files: Sent[];
  /** The part file or value that names each asset. */
  users: Map<Sent, string>;
  /** Every file of the preset the parts read, also in the parts the project has: from the preset's root. */
  read: Set<string>;
}

export const textAt = (root: string, file: string): string => {
  if (!READ.test(file)) return '';
  const text = textOf(contentOf(root, file) ?? Buffer.alloc(0)) ?? '';
  return /\.(css|scss|sass|less)$/i.test(file) ? withoutComments(text) : text;
};

/** Every declaration of a value that holds, at the root and under each theme. */
const written = (value: ReadValue): string[] =>
  [...value.atRoot.slice(-1), ...[...value.atThemes.values()].map((all) => all.at(-1)!)].map(
    (d) => d.value,
  );

/** Adds to `values` those they refer to, to the end, without the ones the project has. */
export function followRefs(
  all: ReadValue[],
  values: ReadValue[],
  hasValue: (name: string) => boolean,
): void {
  const byName = new Map(all.map((value) => [value.name, value]));
  for (const value of values)
    // grows while it is walked
    for (const ref of written(value).flatMap(refsOf)) {
      const other = byName.get(ref);
      if (other && !hasValue(ref) && !values.includes(other)) values.push(other);
    }
}

/** `hasPart` and `hasValue` say what the project has already: it is not brought, and not followed further. */
export function needsOf(
  preset: OpenPreset,
  asked: PresetPart[],
  hasPart: (part: PresetPart) => boolean,
  hasValue: (name: string) => boolean,
  partText: (file: Sent) => string = (file) => textAt(preset.layout.root, file.from),
): Needs {
  const { root } = preset.layout;
  const sent = preset.files.map((file) => file.from);
  const imports = readImports(root, sent, { sure: true });
  const owner = new Map(preset.parts.flatMap((part) => part.files.map((f) => [f.from, part])));
  const parts = [...asked];
  for (const part of parts)
    // grows while it is walked
    for (const { from } of part.files)
      for (const target of READ.test(from) ? imports(from) : []) {
        const other = owner.get(target);
        if (other && !parts.includes(other) && !hasPart(other)) parts.push(other);
      }

  const read = new Set(parts.flatMap((part) => part.files.map((file) => file.from)));
  for (const from of read)
    // grows while it is walked
    for (const target of READ.test(from) ? imports(from) : []) read.add(target);

  const sources = parts.flatMap((part) =>
    part.files.map((file) => ({ name: file.to, text: partText(file) })),
  );
  const texts = sources.map(({ text }) => text);
  const all = readValues(readValueFiles(preset.layout));
  // any naming of a value counts, also in a script, and one put together there (`--color-${tone}`)
  const named = new Set(texts.flatMap((text) => text.match(/--[\w-]+/g) ?? []));
  const starts = texts.flatMap((text) =>
    [...text.matchAll(/(--[\w-]+)\$\{/g)].map((found) => found[1]!),
  );
  const used = all.filter(
    ({ name }) => named.has(name) || starts.some((start) => name.startsWith(start)),
  );
  const values = used.filter(({ name }) => !hasValue(name));
  followRefs(all, values, hasValue);

  for (const value of values) sources.push({ name: value.name, text: written(value).join('\n') });
  const ofKind = (kind: MapKind): Sent[] => preset.files.filter((file) => file.kind === kind);
  const fonts = ofKind('fonts');
  const families = fonts
    .filter((file) => file.from.endsWith('.css'))
    .flatMap((file) =>
      [...textAt(root, file.from).matchAll(/font-family:\s*['"]?([^'";}]+)/g)].map((m) => m[1]!),
    );
  const users = new Map<Sent, string>();
  const family = sources.find(({ text }) => families.some((name) => text.includes(name.trim())));
  // The font stylesheet names every file in the set.
  if (family) for (const file of fonts) users.set(file, family.name);
  for (const file of ofKind('images')) {
    const address = file.to.replace(/^public\//, '');
    const source = sources.find(({ text }) => text.includes(address));
    if (source) users.set(file, source.name);
  }
  return {
    parts,
    read,
    values: all.filter((value) => values.includes(value)),
    known: used.filter(({ name }) => hasValue(name)),
    files: [...users.keys()],
    users,
  };
}
