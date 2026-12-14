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
  /** Every file of the preset the parts read, also in the parts the project has: from the preset's root. */
  read: Set<string>;
}

const textAt = (root: string, file: string): string => {
  if (!READ.test(file)) return '';
  const text = textOf(contentOf(root, file) ?? Buffer.alloc(0)) ?? '';
  return /\.(css|scss|sass|less)$/i.test(file) ? withoutComments(text) : text;
};

/** Every declaration of a value that holds, at the root and under each theme. */
const written = (value: ReadValue): string[] =>
  [...value.atRoot.slice(-1), ...[...value.atThemes.values()].map((all) => all.at(-1)!)].map(
    (d) => d.value,
  );

/** `hasPart` and `hasValue` say what the project has already: it is not brought, and not followed further. */
export function needsOf(
  preset: OpenPreset,
  asked: PresetPart[],
  hasPart: (part: PresetPart) => boolean,
  hasValue: (name: string) => boolean,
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

  const texts = parts.flatMap((part) => part.files.map((file) => textAt(root, file.from)));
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
  const byName = new Map(all.map((value) => [value.name, value]));
  for (const value of values)
    for (const ref of written(value).flatMap(refsOf)) {
      const other = byName.get(ref);
      if (other && !hasValue(ref) && !values.includes(other)) values.push(other);
    }

  const said = [...texts, ...values.flatMap(written)].join('\n');
  const ofKind = (kind: MapKind): Sent[] => preset.files.filter((file) => file.kind === kind);
  const fonts = ofKind('fonts');
  const families = fonts
    .filter((file) => file.from.endsWith('.css'))
    .flatMap((file) =>
      [...textAt(root, file.from).matchAll(/font-family:\s*['"]?([^'";}]+)/g)].map((m) => m[1]!),
    );
  return {
    parts,
    read,
    values: all.filter((value) => values.includes(value)),
    known: used.filter(({ name }) => hasValue(name)),
    files: [
      // the fonts are one set: the stylesheet that declares them names every file
      ...(families.some((family) => said.includes(family.trim())) ? fonts : []),
      ...ofKind('images').filter((file) => said.includes(file.to.replace(/^public\//, ''))),
    ],
  };
}
