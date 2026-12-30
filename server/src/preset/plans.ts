import {
  entriesOf,
  fontsTwice,
  isScaffold,
  landed,
  linkFonts,
  needValueFile,
  note,
  recordedHash,
  sha,
  Taking,
  valueFileFor,
  WEB_MIRROR_TEST,
} from './taking.ts';
import type { Note } from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { contentOf } from '../project/contents.ts';
import { readCss } from '../project/css.ts';
import { filesUnder, kindOf, readText } from '../project/files.ts';
import {
  MAP_FILE,
  needDesignSystem,
  WEB_MIRROR,
  WEB_PLACES,
  WEB_VALUES,
  type ProjectLayout,
} from '../project/layout.ts';
import { changeMirror } from '../project/mirror.ts';
import { partFiles } from '../project/parts.ts';
import { mapWith } from '../project/record.ts';
import { readValueFiles, readValues, type ReadValue, type ValueFile } from '../project/values.ts';
import type { Change, Plan } from '../write/writes.ts';
import { bringValues } from './bring-values.ts';
import { needsOf } from './closure.ts';
import { names, usesVite, withImport } from './load-fonts.ts';
import type { OpenPreset, PresetPart } from './presets.ts';

/* What `create_part` and `create_design_system` write (docs/SPEC.md, "Presets"). */

/** Brings values of the preset into the project's value file, and into its mirror where it has one. */
export function addValues(
  files: ValueFile[],
  file: ValueFile,
  values: ReadValue[],
  taking: Taking,
): Note[] {
  const notes: Note[] = [];
  const brought = bringValues(file, taking.preset.layout.root, values);
  taking.changes.set(file.file, { path: file.file, after: brought.text, read: file.text });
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
  const names = new Set(values.map((value) => value.name));
  const mirror = readText(taking.root, WEB_MIRROR);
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
    taking.changes.set(WEB_MIRROR, { path: WEB_MIRROR, after: next.text, read: mirror });
    if (next.left.length)
      notes.push(
        note(
          'css_only',
          `In the CSS only, with no place in ${WEB_MIRROR}: ${next.left.join(', ')}.`,
          next.left,
        ),
      );
  }
  return notes;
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
      (file) => !file.endsWith('/.gitkeep') && !isScaffold(contentOf(root, file)!),
    );
  const hasPart = (part: PresetPart): boolean => filesOf(part).length > 0;
  if (hasPart(asked))
    throw refuse('part_exists', `The project already has the part ${partId}.`, [partId]);

  const files = readValueFiles(project);
  const before = readValues(files);
  const known = new Map(before.map((value) => [value.name, value]));
  const needs = needsOf(preset, [asked], hasPart, (name) => known.has(name));

  const taking = new Taking(root, preset);
  await taking.put([...needs.parts.flatMap((part) => part.files), ...needs.files]);
  taking.clear();
  const notes: Note[] = [];
  const others = needs.parts.slice(1).map((part) => part.id);
  if (others.length)
    notes.push(
      note('comes_with', `It needs these parts, which come with it: ${others.join(', ')}.`, others),
    );
  // every part the project has that is read on the way, not only those the new one imports itself
  for (const part of preset.parts.filter((one) => !needs.parts.includes(one))) {
    const asTaken: string[] = [];
    const own: string[] = [];
    for (const { from, to } of part.files.filter((file) => needs.read.has(file.from))) {
      const there = contentOf(root, to);
      if (there?.equals(contentOf(preset.layout.root, from)!)) continue;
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
      throw refuse(
        'older_version',
        `The preset is at another version than the one the project took, and ${partId} reads files that differ: ${asTaken.join(', ')}. Bring the preset's version first, then add the part.`,
        asTaken,
      );
  }

  const places = [...project.places];
  const file = valueFileFor(project, files, valueFile);
  if (needs.values.length) {
    if (!file) throw needValueFile(project, 'create_part');
    notes.push(...addValues(files, file, needs.values, taking));
  }
  const fonts = await taking.unloadedFonts();
  if (file && fonts.length && usesVite(root)) {
    const text = (taking.changes.get(file.file)?.after as string | undefined) ?? file.text;
    const after = fonts.reduce(withImport, text);
    taking.changes.set(file.file, { path: file.file, after, read: file.text });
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
    const read = readText(root, MAP_FILE);
    taking.changes.set(MAP_FILE, { path: MAP_FILE, after: mapWith(root, landed(entries)), read });
  }
  return {
    changes: [...taking.changes.values()],
    places,
    notes: [
      ...notes,
      ...taking.keptNote(),
      ...(fonts.length ? await fontsTwice(root, preset, taking.changes) : []),
    ],
  };
}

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
  const values = readText(root, WEB_VALUES);
  const changes: Change[] = [{ path: WEB_VALUES, after: EMPTY_VALUES, read: values }];
  const mirror = readText(root, WEB_MIRROR);
  const ours = mirror === null || mirror.startsWith('// Design system: not set');
  if (ours && kindOf(root, 'tsconfig.json') === 'file')
    changes.push({ path: WEB_MIRROR, after: EMPTY_MIRROR, read: mirror });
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
  await taking.put(
    preset.files.filter((file) => typed || ![WEB_MIRROR, WEB_MIRROR_TEST].includes(file.to)),
    placeholders,
  );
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
      ...(await fontsTwice(root, preset, taking.changes)),
      ...toDo(root, `write the preset's name there, "${preset.folder.name}"`),
    ],
  };
}
