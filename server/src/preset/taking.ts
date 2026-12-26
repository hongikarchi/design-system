import { createHash } from 'node:crypto';
import path from 'node:path';
import {
  mapKinds,
  type MapEntries,
  type MapKind,
  type Note,
  type OperationName,
} from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { filesUnder, isUnder, readBytes, readJson, readMany } from '../project/files.ts';
import { uncommitted } from '../project/git.ts';
import { RECORD_FILE, WEB_PLACES, WEB_VALUES, type ProjectLayout } from '../project/layout.ts';
import { recordWith } from '../project/record.ts';
import type { ValueFile } from '../project/values.ts';
import type { Change } from '../write/writes.ts';
import { isLoaded, loadedTwice } from './load-fonts.ts';
import { versionOf, type OpenPreset, type Sent } from './presets.ts';

/* What every write of a preset's content has in common: the files that go into the project and what is written down of
   them. */

export const note = (code: Note['code'], message: string, list: string[]): Note => ({
  code,
  message,
  list,
});

export const sha = (data: Buffer | string): string =>
  createHash('sha256').update(data).digest('hex');

/** The files code-manager's web template starts a project with and a preset has its own of: the button that stands in
    until a design system comes. By their SHA-256, with LF line ends; one a person changed is theirs. */
const SCAFFOLD = new Set([
  '794edbca7fc48d4c1d90ef8366d3e29e2bdcc7f8a89bbb260718350a4d6eac14', // Button.css
  '7bd27585405ad4cd9fbc68755384f2a79ede1984f08de84081808abc9f94427d', // Button.tsx
  '548b84ed09931ebb1d56b0aeee320f17523afa6f99e954c92ce6b2bf0d6e336b', // Button.test.tsx
]);
export const isScaffold = (bytes: Buffer): boolean =>
  SCAFFOLD.has(sha(bytes.toString('utf8').replaceAll('\r\n', '\n')));
export const WEB_MIRROR_TEST = 'src/tokens/tokens.test.ts';

/** Collects the files of a preset that go into a project, and says what stays. */
export class Taking {
  readonly root: string;
  readonly preset: OpenPreset;
  readonly changes = new Map<string, Change>();
  readonly taken: Sent[] = [];
  /** The project's own files where the preset has others. */
  readonly kept: string[] = [];
  /** The SHA-256 of each file taken, by where it lies in the preset. */
  readonly #sums = new Map<string, string>();

  constructor(root: string, preset: OpenPreset) {
    this.root = root;
    this.preset = preset;
  }

  /** `replace` names files of the project that go for the preset's, whatever they hold. */
  async put(files: Sent[], replace: Set<string> = new Set()): Promise<void> {
    const [preset, project] = await Promise.all([
      readMany(
        this.preset.layout.root,
        files.map((file) => file.from),
      ),
      readMany(
        this.root,
        files.map((file) => file.to),
      ),
    ]);
    for (const file of files) {
      const bytes = preset.get(file.from)!;
      const there = project.get(file.to) ?? null;
      if (there && !there.equals(bytes) && !isScaffold(there) && !replace.has(file.to)) {
        this.kept.push(file.to);
        continue;
      }
      this.taken.push(file);
      this.#sums.set(file.from, sha(bytes));
      if (!there?.equals(bytes))
        this.changes.set(file.to, { path: file.to, after: bytes, read: there });
    }
  }

  /** Removes what the web template left to hold a place: its empty `.gitkeep`, and the rest of its button. */
  clear(): void {
    const folders = new Set<string>();
    for (const { to } of this.taken)
      for (let at = path.posix.dirname(to); at !== '.'; at = path.posix.dirname(at))
        folders.add(at);
    for (const folder of folders)
      if (readBytes(this.root, `${folder}/.gitkeep`)?.length === 0)
        this.changes.set(`${folder}/.gitkeep`, {
          path: `${folder}/.gitkeep`,
          after: null,
          read: '',
        });
    const button = `${WEB_PLACES.components}/button`;
    if (!folders.has(button)) return;
    for (const file of filesUnder(this.root, button)) {
      const there = readBytes(this.root, file)!;
      if (!this.changes.has(file) && isScaffold(there))
        this.changes.set(file, { path: file, after: null, read: there });
    }
  }

  /** Writes down what was taken. `map` holds the entries of the preset's map that brought it. */
  async record(map: Partial<MapEntries>): Promise<void> {
    const { root } = this.preset.layout;
    const from = this.taken.map((file) => file.from);
    const read = readBytes(this.root, RECORD_FILE);
    const record = recordWith(this.root, {
      preset: this.preset.folder.id,
      commit: await versionOf(this.preset.folder),
      uncommitted: (await uncommitted(root, from)).size > 0,
      map,
      files: Object.fromEntries(
        this.taken.map(({ from, to }) => [to, { from, sha256: this.#sums.get(from)! }]),
      ),
    });
    this.changes.set(RECORD_FILE, { path: RECORD_FILE, after: record, read });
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

export const linkFonts = (sheets: string[]): Note[] =>
  sheets.length
    ? [
        note(
          'link_fonts',
          `Nothing loads the fonts yet: link ${sheets.join(', ')} in the page's HTML.`,
          sheets,
        ),
      ]
    : [];

/** Which line goes is the project's to choose: the program writes no page. */
export async function fontsTwice(
  root: string,
  preset: OpenPreset,
  changes: Map<string, Change>,
): Promise<Note[]> {
  const where = await loadedTwice(root, preset, changes);
  return where.length
    ? [
        note(
          'fonts_twice',
          `The same fonts are loaded more than once: ${where.join(', ')}. Keep one of these lines and take the others out.`,
          where,
        ),
      ]
    : [];
}

/** The entries of a preset's map that bring these files. */
export function entriesOf(preset: OpenPreset, files: Sent[]): Partial<MapEntries> {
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

/** The SHA-256 the project's record has of a file taken from a preset. */
export const recordedHash = (root: string, file: string): string | undefined =>
  (readJson(root, RECORD_FILE) as { files?: Record<string, { sha256?: string }> } | null)?.files?.[
    file
  ]?.sha256;

/** Entries of a preset's map as a project's own map names them: by where they landed. */
export const landed = (entries: Partial<MapEntries>): Partial<MapEntries> =>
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

/** The value file a project's new values go into (docs/SPEC.md, "Where a new value goes"); undefined when the project
    has several and `asked` names none of them. */
export function valueFileFor(
  project: ProjectLayout,
  files: ValueFile[],
  asked?: string,
): ValueFile | undefined {
  const choices = project.layout === 'web' ? [WEB_VALUES] : project.valueFiles;
  const at = asked ?? (choices.length === 1 ? choices[0] : undefined);
  return files.find((one) => one.file === at && choices.includes(one.file));
}
export function needValueFile(project: ProjectLayout, operation: OperationName): Error {
  const choices = project.valueFiles;
  return choices.length
    ? refuse(
        'file_required',
        `Say with \`file\` which value file its values go into: ${choices.join(', ')}.`,
        choices,
        [operation],
      )
    : refuse('no_layout', "The project's map names no CSS file under `tokens`.");
}
