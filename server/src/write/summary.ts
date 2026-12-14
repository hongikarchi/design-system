import type { Operation } from '../operations/registry.ts';
import type {
  ActivityEntry,
  ActivitySummary,
  DiffFile,
  DiffLine,
  FileSummary,
  Preview,
  PreviewPage,
  PreviewPageText,
  PreviewSummary,
  Written,
  WrittenSummary,
} from '../../../contracts/operations.ts';

/* What an agent is given of a change (docs/SPEC.md, "Writing"): a conversation holds a few thousand words, and a whole
   preset is some 500 files. So a change is told within a fixed size, with what was left out said plainly and
   `get_preview` to read it. */

/** The characters of one file's diff, and of all of them together, that a summary shows. */
export const ONE_DIFF = 8_000;
export const ALL_DIFFS = 24_000;
/** The new files named one by one; more are told by folder. */
export const NAMED = 60;
/** The characters of one note. */
export const NOTE = 2_000;

const SIGN = { add: '+', del: '-', same: ' ', gap: '' } as const;
export const diffText = (lines: DiffLine[]): string =>
  lines.map(({ kind, text }) => SIGN[kind] + text).join('\n');

/** A file of a change without its lines. */
export function rowOf({ lines, left_out: left = 0, ...file }: DiffFile): FileSummary {
  const count = (kind: DiffLine['kind']): number =>
    lines.filter((line) => line.kind === kind).length;
  return {
    ...file,
    added: count('add') + (file.change === 'added' ? left : 0),
    removed: count('del') + (file.change === 'deleted' ? left : 0),
  };
}

type Folder = PreviewSummary['folders'][number];
/** The files told by the folder they lie in: the third one down, or the second when that still makes many. */
function foldersOf(files: FileSummary[]): Folder[] {
  for (const depth of [3, 2]) {
    const folders = new Map<string, Folder>();
    for (const file of files) {
      const path = file.path.split('/').slice(0, -1).slice(0, depth).join('/') || '.';
      const folder = folders.get(path) ?? { path, files: 0, lines: 0, size: 0 };
      folder.files += 1;
      folder.lines += file.added;
      folder.size += file.size ?? 0;
      folders.set(path, folder);
    }
    if (folders.size <= NAMED || depth === 2) return [...folders.values()];
  }
  return [];
}

/** The start of a diff, as many whole lines as fit, and how many more there are. */
function firstLines(text: string, limit: number): string {
  const end = text.lastIndexOf('\n', limit);
  const left = text.slice(Math.max(end, 0)).split('\n').length - (end < 0 ? 0 : 1);
  return `${end < 0 ? '' : text.slice(0, end) + '\n'}… ${left} more lines`;
}

const cutNote = (message: string): string =>
  message.length > NOTE ? `${message.slice(0, NOTE)}…` : message;

export function summarizePreview(preview: Preview): PreviewSummary {
  const { files: all, notes, ...rest } = preview;
  const rows = all.map((file) => ({ file, row: rowOf(file) }));
  const many = rows.filter(({ row }) => row.change === 'added').length > NAMED;
  const named = rows.filter(({ row }) => !many || row.change !== 'added');
  const grouped = rows.filter((one) => !named.includes(one)).map(({ row }) => row);

  // what the project loses or changes is shown before what it gains, the short before the long
  const rank = { changed: 0, deleted: 1, added: 2 };
  const texts = named
    .filter(({ file }) => file.lines.length)
    .map(({ file, row }) => ({ row, text: diffText(file.lines) }))
    .sort((a, b) => rank[a.row.change] - rank[b.row.change] || a.text.length - b.text.length);
  let room = ALL_DIFFS;
  const partly = new Set<FileSummary>();
  for (const { row, text } of texts) {
    const limit = Math.min(ONE_DIFF, room);
    row.diff = text.length > limit ? firstLines(text, limit) : text;
    if (row.diff !== text) partly.add(row);
    room -= row.diff.length;
  }

  const hidden = named.filter(
    ({ row }) =>
      partly.has(row) || (row.diff === undefined && !row.binary && row.added + row.removed > 0),
  ).length;
  const cut = notes.filter((note) => note.message.length > NOTE).length;
  const left = [
    grouped.length && `${grouped.length} new files are told by folder only`,
    hidden && `of ${hidden} named files the lines are not shown, or only the first`,
    cut && `${cut} notes are cut`,
  ].filter(Boolean);
  const count = (change: FileSummary['change']): number =>
    rows.filter(({ row }) => row.change === change).length;
  return {
    ...rest,
    total: {
      files: rows.length,
      added: count('added'),
      changed: count('changed'),
      deleted: count('deleted'),
      size: rows.reduce((sum, { row }) => sum + (row.size ?? 0), 0),
    },
    files: named.map(({ row }) => row),
    folders: foldersOf(grouped),
    notes: notes.map((note) => cutNote(note.message)),
    left_out: left.length
      ? `Not all of this change is here: ${left.join('; ')}. Say so when you show it. ` +
        'get_preview with this `preview` reads the rest: a folder or a file as `path`, or everything without it.'
      : null,
  };
}

const summarizeWritten = ({ files }: Written): WrittenSummary =>
  files.length > NAMED ? { written: files.length } : { written: files.length, files };

const summarizeEntry = ({ files, ...entry }: ActivityEntry): ActivitySummary => ({
  ...entry,
  files: files.length,
});

const pageText = ({ lines, notes, ...page }: PreviewPage): PreviewPageText => ({
  ...page,
  diff: diffText(lines),
  notes: notes.map((note) => note.message),
});

/** An operation's answer as an agent gets it: the same, but for the changes in it. */
export function forAgent({ name, writes }: Operation, answer: unknown): unknown {
  if (name === 'list_activity') return (answer as ActivityEntry[]).map(summarizeEntry);
  if (name === 'get_preview') return pageText(answer as PreviewPage);
  if (!writes) return answer;
  return 'preview' in (answer as object)
    ? summarizePreview(answer as Preview)
    : summarizeWritten(answer as Written);
}
