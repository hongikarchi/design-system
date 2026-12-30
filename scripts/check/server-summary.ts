// What an agent is given of a change (docs/SPEC.md, "Writing"), said a second time and apart from
// server/src/write/summary.rs: server-answers.ts works out of an answer of the API what the tools have to give. A
// conversation holds a few thousand words, and a whole preset is some 500 files. So a change is told within a fixed
// size, with what was left out said plainly and `get_preview` to read it.
import type {
  ActivityEntry,
  ActivitySummary,
  DiffFile,
  DiffLine,
  FileSummary,
  OperationName,
  Preview,
  PreviewPage,
  PreviewPageText,
  PreviewSummary,
  Written,
  WrittenSummary,
} from '../../contracts/operations.ts';

/** The characters of one file's diff, and of all of them together, that a summary shows. */
const ONE_DIFF = 8_000;
const ALL_DIFFS = 24_000;
/** The new files named one by one; more are told by folder. */
const NAMED = 60;
/** The characters of one note. */
const NOTE = 2_000;

const SIGN = { add: '+', del: '-', same: ' ', gap: '' } as const;
const diffText = (lines: DiffLine[]): string =>
  lines.map(({ kind, text }) => SIGN[kind] + text).join('\n');

/** A file of a change without its lines. */
function rowOf({
  lines,
  left_out: _,
  left_out_counts: left = { added: 0, removed: 0 },
  ...file
}: DiffFile): FileSummary {
  const count = (kind: DiffLine['kind']): number =>
    lines.filter((line) => line.kind === kind).length;
  return {
    ...file,
    added: count('add') + left.added,
    removed: count('del') + left.removed,
  };
}

type Folder = PreviewSummary['folders'][number];
/** The files told by the folder they lie in: the third one down, or the second when that still makes many. */
function foldersOf(files: FileSummary[]): Folder[] {
  for (const depth of [3, 2]) {
    const folders = new Map<string, Folder>();
    for (const { path: file, change, added, removed, size = 0 } of files) {
      const path = file.split('/').slice(0, -1).slice(0, depth).join('/') || '.';
      const key = `${change} ${path}`;
      const folder = folders.get(key) ?? { path, change, files: 0, lines: 0, size: 0 };
      folder.files += 1;
      folder.lines += added + removed;
      folder.size += size;
      folders.set(key, folder);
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

/** Never cut between the two units of one code point: an emoji is two of the units a length counts. */
const startOf = (text: string, limit: number): string =>
  text.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');
const cutNote = (message: string): string =>
  message.length > NOTE ? `${startOf(message, NOTE)}…` : message;

function summarizePreview(preview: Preview): PreviewSummary {
  const { files: all, kept, notes, ...rest } = preview;
  const rows = all.map((file) => ({ file, row: rowOf(file) }));
  const many = new Set(
    (['added', 'changed', 'deleted'] as const).filter(
      (change) => rows.filter(({ row }) => row.change === change).length > NAMED,
    ),
  );
  const named = rows.filter(({ row }) => !many.has(row.change));
  const stays = (kept ?? []).slice(0, NAMED).map((file) => ({ file, row: rowOf(file) }));
  const grouped = rows.filter((one) => !named.includes(one)).map(({ row }) => row);

  // what stays as the project's, then what it loses or changes, then what it gains; the short before the long
  const rank = { changed: 1, deleted: 2, added: 3 };
  const own = new Set(stays.map(({ row }) => row));
  const order = (row: FileSummary): number => (own.has(row) ? 0 : rank[row.change]);
  const texts = [...stays, ...named]
    .filter(({ file }) => file.lines.length)
    .map(({ file, row }) => ({ row, text: diffText(file.lines) }))
    .sort((a, b) => order(a.row) - order(b.row) || a.text.length - b.text.length);
  let room = ALL_DIFFS;
  const partly = new Set<FileSummary>();
  for (const { row, text } of texts) {
    const limit = Math.min(ONE_DIFF, room);
    row.diff = text.length > limit ? firstLines(text, limit) : text;
    if (row.diff !== text) partly.add(row);
    room -= row.diff.length;
  }

  const hidden = [...stays, ...named].filter(
    ({ row }) =>
      partly.has(row) || (row.diff === undefined && !row.binary && row.added + row.removed > 0),
  ).length;
  const cut = notes.filter((note) => note.message.length > NOTE).length;
  const left = [
    grouped.length && `${grouped.length} files are told by folder only`,
    (kept?.length ?? 0) > NAMED && `${kept!.length - NAMED} files that stay are not named here`,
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
    ...(kept ? { kept: stays.map(({ row }) => row) } : {}),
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
export function forAgent(
  { name, writes }: { name: OperationName; writes: boolean },
  answer: unknown,
): unknown {
  if (name === 'list_activity') return (answer as ActivityEntry[]).map(summarizeEntry);
  if (name === 'get_preview') return pageText(answer as PreviewPage);
  if (!writes) return answer;
  return 'preview' in (answer as object)
    ? summarizePreview(answer as Preview)
    : summarizeWritten(answer as Written);
}
