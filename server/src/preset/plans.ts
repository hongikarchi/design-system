import { createHash } from 'node:crypto';
import path from 'node:path';
import {
  mapKinds,
  type MapEntries,
  type MapKind,
  type Note,
} from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { readCss } from '../project/css.ts';
import { filesUnder, isUnder, kindOf, readBytes, readJson, readText } from '../project/files.ts';
import { uncommitted } from '../project/git.ts';
import {
  MAP_FILE,
  needDesignSystem,
  RECORD_FILE,
  WEB_MIRROR,
  WEB_PLACES,
  WEB_VALUES,
  type ProjectLayout,
} from '../project/layout.ts';
import { changeMirror } from '../project/mirror.ts';
import { partFiles } from '../project/parts.ts';
import { mapWith, recordWith } from '../project/record.ts';
import { readValueFiles, readValues } from '../project/values.ts';
import type { Change, Plan } from '../write/writes.ts';
import { bringValues } from './bring-values.ts';
import { needsOf } from './closure.ts';
import { isLoaded, names, usesVite, withImport } from './load-fonts.ts';
import { versionOf, type OpenPreset, type PresetPart, type Sent } from './presets.ts';

/* What `create_part` and `create_design_system` write (docs/SPEC.md, "Presets"). */

const note = (code: Note['code'], message: string, list: string[]): Note => ({
  code,
  message,
  list,
});

const sha = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');

/** The files code-manager's web template starts a project with and a preset has its own of: the button that stands in
    until a design system comes. By their SHA-256, with LF line ends; one a person changed is theirs. */
const SCAFFOLD = new Set([
  '794edbca7fc48d4c1d90ef8366d3e29e2bdcc7f8a89bbb260718350a4d6eac14', // Button.css
  '7bd27585405ad4cd9fbc68755384f2a79ede1984f08de84081808abc9f94427d', // Button.tsx
  '548b84ed09931ebb1d56b0aeee320f17523afa6f99e954c92ce6b2bf0d6e336b', // Button.test.tsx
]);
const isScaffold = (bytes: Buffer): boolean =>
  SCAFFOLD.has(sha(bytes.toString('utf8').replaceAll('\r\n', '\n')));
const WEB_MIRROR_TEST = 'src/tokens/tokens.test.ts';

/** Collects the files of a preset that go into a project, and says what stays. */
class Taking {
  readonly root: string;
  readonly preset: OpenPreset;
  readonly changes = new Map<string, Change>();
  readonly taken: Sent[] = [];
  /** The project's own files where the preset has others. */
  readonly kept: string[] = [];

  constructor(root: string, preset: OpenPreset) {
    this.root = root;
    this.preset = preset;
  }

  put(file: Sent, replace = false): void {
    const bytes = readBytes(this.preset.layout.root, file.from)!;
    const there = readBytes(this.root, file.to);
    if (there && !there.equals(bytes) && !isScaffold(there) && !replace) {
      this.kept.push(file.to);
      return;
    }
    this.taken.push(file);
    if (!there?.equals(bytes)) this.changes.set(file.to, { path: file.to, after: bytes });
  }

  /** Removes what the web template left to hold a place: its empty `.gitkeep`, and the rest of its button. */
  clear(): void {
    const folders = new Set<string>();
    for (const { to } of this.taken)
      for (let at = path.posix.dirname(to); at !== '.'; at = path.posix.dirname(at))
        folders.add(at);
    for (const folder of folders)
      if (readBytes(this.root, `${folder}/.gitkeep`)?.length === 0)
        this.changes.set(`${folder}/.gitkeep`, { path: `${folder}/.gitkeep`, after: null });
    const button = `${WEB_PLACES.components}/button`;
    if (!folders.has(button)) return;
    for (const file of filesUnder(this.root, button))
      if (!this.changes.has(file) && isScaffold(readBytes(this.root, file)!))
        this.changes.set(file, { path: file, after: null });
  }

  /** Writes down what was taken. `map` holds the entries of the preset's map that brought it. */
  async record(map: Partial<MapEntries>): Promise<void> {
    const { root } = this.preset.layout;
    const from = this.taken.map((file) => file.from);
    const record = recordWith(this.root, {
      commit: await versionOf(this.preset.folder),
      uncommitted: (await uncommitted(root, from)).size > 0,
      map,
      files: Object.fromEntries(
        this.taken.map((file) => [
          file.to,
          { from: file.from, sha256: sha(readBytes(root, file.from)!) },
        ]),
      ),
    });
    this.changes.set(RECORD_FILE, { path: RECORD_FILE, after: record });
  }

  keptNote(): Note[] {
    return this.kept.length
      ? [
          note(
            'kept',
            `The project's own files are kept; the preset has others there: ${this.kept.join(', ')}.`,
            this.kept,
          ),
        ]
      : [];
  }

  /** The served address of the fonts' stylesheet taken, when nothing of the project loads it. */
  async unloadedFonts(): Promise<string[]> {
    const sheets = this.taken
      .filter(({ kind, to }) => kind === 'fonts' && to.endsWith('.css'))
      .map(({ to }) => to.replace(/^public/, ''));
    const left: string[] = [];
    for (const sheet of sheets) if (!(await isLoaded(this.root, sheet))) left.push(sheet);
    return left;
  }
}

const linkFonts = (sheets: string[]): Note[] =>
  sheets.length
    ? [
        note(
          'link_fonts',
          `Nothing loads the fonts yet: link ${sheets.join(', ')} in the page's HTML.`,
          sheets,
        ),
      ]
    : [];

/** The entries of a preset's map that bring these files. */
function entriesOf(preset: OpenPreset, files: Sent[]): Partial<MapEntries> {
  const { map } = preset.layout;
  return Object.fromEntries(
    mapKinds
      .map((kind): [MapKind, Record<string, string>] => [
        kind,
        Object.fromEntries(
          Object.entries(map[kind]).filter(([from]) =>
            files.some((file) => file.kind === kind && isUnder(file.from, from)),
          ),
        ),
      ])
      .filter(([, entries]) => Object.keys(entries).length),
  );
}

/** Adds one part with what it needs and the project lacks. */
export async function planPart(
  project: ProjectLayout,
  preset: OpenPreset,
  partId: string,
  valueFile?: string,
): Promise<Plan> {
  needDesignSystem(project);
  const { root } = project;
  const asked = preset.parts.find((part) => part.id === partId && part.offered);
  if (!asked)
    throw refuse('part_not_found', `The preset has no part ${partId}.`, [partId], ['get_preset']);
  const own = new Map(partFiles(project).map((part) => [part.id, part.files]));
  /** The project's files of a part: those it lists, and those lying where the part would land. */
  const filesOf = (part: PresetPart): string[] =>
    [...new Set([...(own.get(part.id) ?? []), ...filesUnder(root, part.path)])].filter(
      (file) => !file.endsWith('/.gitkeep') && !isScaffold(readBytes(root, file)!),
    );
  const hasPart = (part: PresetPart): boolean => filesOf(part).length > 0;
  if (hasPart(asked))
    throw refuse('part_exists', `The project already has the part ${partId}.`, [partId]);

  const files = readValueFiles(project);
  const before = readValues(files);
  const known = new Map(before.map((value) => [value.name, value]));
  const keptParts = new Set<PresetPart>();
  const needs = needsOf(
    preset,
    asked,
    (part) => {
      const has = hasPart(part);
      if (has) keptParts.add(part);
      return has;
    },
    (name) => known.has(name),
  );

  const taking = new Taking(root, preset);
  for (const file of [...needs.parts.flatMap((part) => part.files), ...needs.files])
    taking.put(file);
  taking.clear();
  const notes: Note[] = [];
  const others = needs.parts.slice(1).map((part) => part.id);
  if (others.length)
    notes.push(
      note('comes_with', `It needs these parts, which come with it: ${others.join(', ')}.`, others),
    );
  for (const part of keptParts) {
    const asTaken: string[] = [];
    const own: string[] = [];
    for (const { from, to } of part.files.filter((file) => needs.read.has(file.from))) {
      const there = readBytes(root, to);
      if (there?.equals(readBytes(preset.layout.root, from)!)) continue;
      (there && recordedHash(root, to) === sha(there) ? asTaken : own).push(to);
    }
    if (own.length)
      notes.push(
        note(
          'kept',
          `It reads these files of ${part.id}. The project's own are kept, and they are not the same as the preset's: ${own.join(', ')}.`,
          own,
        ),
      );
    if (asTaken.length)
      notes.push(
        note(
          'other_version',
          `It reads these files of ${part.id}, which the project took from another version of the preset and which are kept as they are: ${asTaken.join(', ')}. The part may lack its look, or fail its test, until both are of one version.`,
          asTaken,
        ),
      );
  }

  const places = [...project.places];
  const choices = project.layout === 'web' ? [WEB_VALUES] : project.valueFiles;
  const at = valueFile ?? (choices.length === 1 ? choices[0] : undefined);
  const file = files.find((one) => one.file === at && choices.includes(one.file));
  if (needs.values.length) {
    if (!file)
      throw refuse(
        choices.length ? 'file_required' : 'no_layout',
        choices.length
          ? `Say with \`file\` which value file its values go into: ${choices.join(', ')}.`
          : "The project's map names no CSS file under `tokens`.",
        choices,
        choices.length ? ['create_part'] : undefined,
      );
    const brought = bringValues(file, preset.layout.root, needs.values);
    taking.changes.set(file.file, { path: file.file, after: brought.text });
    if (brought.left.length)
      notes.push(
        note(
          'not_brought',
          `These values change under a condition in the preset, which is not brought: ${brought.left.join(', ')}.`,
          brought.left,
        ),
      );
    const after = readValues(
      files.map((one) =>
        one === file
          ? { file: one.file, text: brought.text, sheet: readCss(brought.text, one.file) }
          : one,
      ),
    );
    const names = new Set(needs.values.map((value) => value.name));
    const mirror = readText(root, WEB_MIRROR);
    const next =
      mirror === null
        ? null
        : changeMirror(
            mirror,
            after
              .filter((value) => names.has(value.name) && value.resolved !== null)
              .map(({ name, resolved }) => ({ name, resolved, add: true })),
          );
    if (next) {
      taking.changes.set(WEB_MIRROR, { path: WEB_MIRROR, after: next.text });
      if (next.left.length)
        notes.push(
          note(
            'css_only',
            `In the CSS only, with no place in ${WEB_MIRROR}: ${next.left.join(', ')}.`,
            next.left,
          ),
        );
    }
  }
  const fonts = await taking.unloadedFonts();
  if (file && fonts.length && usesVite(root)) {
    const text = (taking.changes.get(file.file)?.after as string | undefined) ?? file.text;
    const after = fonts.reduce(withImport, text);
    taking.changes.set(file.file, { path: file.file, after });
  } else notes.push(...linkFonts(fonts));
  const different = needs.known
    .filter((value) => known.get(value.name)!.resolved !== value.resolved)
    .map(
      ({ name, resolved }) => `${name} (${known.get(name)!.resolved}; the preset's is ${resolved})`,
    );
  if (different.length)
    notes.push(
      note(
        'kept',
        `Values the project has already are kept as they are: ${different.join(', ')}.`,
        different.map((one) => one.split(' ')[0]!),
      ),
    );

  const entries = entriesOf(preset, taking.taken);
  await taking.record(entries);
  if (project.layout === 'mapped') {
    // the parts land where the web template has them, so that they find each other, and the map names them there
    places.push(...Object.values(WEB_PLACES));
    taking.changes.set(MAP_FILE, { path: MAP_FILE, after: mapWith(root, landed(entries)) });
  }
  return {
    changes: [...taking.changes.values()],
    places,
    notes: [...notes, ...taking.keptNote()],
  };
}

/** The SHA-256 the project's record has of a file taken from a preset. */
const recordedHash = (root: string, file: string): string | undefined =>
  (readJson(root, RECORD_FILE) as { files?: Record<string, { sha256?: string }> } | null)?.files?.[
    file
  ]?.sha256;

/** Entries of a preset's map as a project's own map names them: by where they landed. */
const landed = (entries: Partial<MapEntries>): Partial<MapEntries> =>
  Object.fromEntries(
    Object.entries(entries).map(([kind, all]) => [
      kind,
      Object.fromEntries(
        Object.entries(all).map(([from, to]) => {
          const at = to === '.' && path.posix.extname(from) ? path.posix.basename(from) : to;
          return [path.posix.join(WEB_PLACES[kind as MapKind], at).replace(/\/$/, ''), to];
        }),
      ),
    ]),
  );

const EMPTY_VALUES = `/* The values of the project. A value is added under :root; tokens.ts holds the same values for code. */
:root {
}
`;
const EMPTY_MIRROR = `// The same values as tokens.css, for code that needs them as numbers or strings.
export const tokens = {} as const;

export type Tokens = typeof tokens;
`;

function needNoDesignSystem(project: ProjectLayout): void {
  if (project.designSystem)
    throw refuse('has_design_system', 'The project has a design system already.');
}
/** What the program writes nowhere but a person should: outside the places of a design system. */
const toDo = (root: string, name: string): Note[] =>
  /^Design system: not set\b/m.test(readText(root, 'docs/DESIGN.md') ?? '')
    ? [
        note('design_doc', `docs/DESIGN.md still says "Design system: not set": ${name}.`, [
          'docs/DESIGN.md',
        ]),
      ]
    : [];

/** The web template's places with no values in them yet, ready for `create_value` and `create_part`. */
export function planEmpty(project: ProjectLayout): Plan {
  needNoDesignSystem(project);
  const { root } = project;
  const changes: Change[] = [{ path: WEB_VALUES, after: EMPTY_VALUES }];
  const mirror = readText(root, WEB_MIRROR);
  const ours = mirror === null || mirror.startsWith('// Design system: not set');
  if (ours && kindOf(root, 'tsconfig.json') === 'file')
    changes.push({ path: WEB_MIRROR, after: EMPTY_MIRROR });
  const notes = toDo(root, 'say there that the project has its own');
  if (project.layout === 'web')
    notes.unshift(
      note(
        'placeholders_go',
        "The web template's placeholder values go; what uses them shows without them until values of the same names are added.",
        [WEB_VALUES],
      ),
    );
  return { changes, places: Object.values(WEB_PLACES), notes };
}

/** The whole preset. */
export async function planWhole(project: ProjectLayout, preset: OpenPreset): Promise<Plan> {
  needNoDesignSystem(project);
  const { root } = project;
  const taking = new Taking(root, preset);
  const typed = kindOf(root, 'tsconfig.json') === 'file';
  const mirror = readText(root, WEB_MIRROR);
  const placeholders = new Set(
    project.layout === 'web' && (mirror === null || mirror.startsWith('// Design system: not set'))
      ? [WEB_VALUES, WEB_MIRROR, WEB_MIRROR_TEST]
      : project.layout === 'web'
        ? [WEB_VALUES]
        : [],
  );
  for (const file of preset.files) {
    if (!typed && [WEB_MIRROR, WEB_MIRROR_TEST].includes(file.to)) continue;
    taking.put(file, placeholders.has(file.to));
  }
  taking.clear();
  await taking.record(preset.layout.map);
  const unloaded = (await taking.unloadedFonts()).filter(
    (sheet) =>
      !(usesVite(root) && taking.taken.some((file) => names(preset.layout.root, file.from, sheet))),
  );
  return {
    changes: [...taking.changes.values()],
    places: Object.values(WEB_PLACES),
    notes: [
      ...taking.keptNote(),
      ...linkFonts(unloaded),
      ...toDo(root, `write the preset's name there, "${preset.folder.name}"`),
    ],
  };
}
