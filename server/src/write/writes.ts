import { createHash, randomUUID } from 'node:crypto';
import {
  UNDO_FOR,
  type ActivityEntry,
  type ApiErrorBody,
  type DiffFile,
  type DiffLine,
  type FromCode,
  type Note,
  type OperationName,
  type Preview,
  type PreviewPage,
  type ProgramEvent,
  type Source,
  type Written,
} from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { isUnder, posix, readMany } from '../project/files.ts';
import { branchOf, uncommitted } from '../project/git.ts';
import { applyAll } from './apply.ts';
import { diffOf, startOf } from './diff.ts';
import { rowOf } from './summary.ts';
import { targetsOf } from './target.ts';

/* The two steps every write into a project takes (docs/SPEC.md, "Writing"): a preview, then exactly that preview. This
   is the only place of the program that writes into a project. */

/** How long a preview is held. */
export const HELD_FOR = 10 * 60 * 1000;

/** A change of more files than this names its wholly new and deleted files without their lines: a whole preset is some
    500 files, more than a person reads or an agent takes in. Those that change are shown with their lines, up to LINES
    in all. */
export const MANY = 20;
export const LINES = 3_000;

/** How much of a change one page of `get_preview` holds: files, or characters of one file's lines. */
export const PAGE_FILES = 200;
export const PAGE_TEXT = 24_000;
/** A line longer than this (a packed script, a drawing) is cut, with how much of it is gone. */
const LINE = 2_000;
const cutLine = (line: DiffLine): DiffLine => {
  if (line.text.length <= LINE) return line;
  const start = startOf(line.text, LINE);
  return { ...line, text: `${start}… (${line.text.length - start.length} more characters)` };
};

/** The files of a change as it is shown at once: of many, the new and deleted ones without their lines, and the changed
    ones with them as long as they are not too many to read (a newer version of a preset changes hundreds of files). */
function brief(files: DiffFile[]): DiffFile[] {
  if (files.length <= MANY) return files;
  let room = LINES;
  return files.map((diff) => {
    if (!diff.lines.length) return diff;
    const of = (...kinds: DiffLine['kind'][]): number =>
      diff.lines.filter((line) => kinds.includes(line.kind)).length;
    const count = of('add', 'del', 'same');
    if (diff.change === 'changed' && count <= room) {
      room -= count;
      return diff;
    }
    return {
      ...diff,
      left_out: count,
      left_out_counts: { added: of('add'), removed: of('del') },
      lines: [],
    };
  });
}

/** What a file of the project will hold; null deletes it. A text is written as UTF-8. */
export interface Change {
  path: string;
  after: string | Buffer | null;
  /** What the file held when the change was worked out from it, null when there was none. What a person saves while the
      preview is made would otherwise be shown as taken out, and written over. */
  read?: string | Buffer | null;
}
/** What an operation wants to write. */
export interface Plan {
  changes: Change[];
  /** The files and folders this write may touch, besides the map and the record: the layout's `places`. */
  places: string[];
  also?: Preview['also'];
  notes?: Note[];
  /** Files that stay as they are, with what the preset has in their place: shown, never written. */
  kept?: { path: string; preset: Buffer }[];
  /** `create_values_from_code`: what the person decides on. */
  fromCode?: FromCode;
}
export interface WriteRequest {
  operation: OperationName;
  project: { id: string; root: string };
  /** The operation's whole input. */
  input: Record<string, unknown>;
  /** What it is asked to change, for the activity. */
  subject: string;
  source: Source;
  /** Works out the change from what is on disk. Asked for a preview only. */
  plan(): Plan | Promise<Plan>;
}

interface Held {
  entry: ActivityEntry;
  inputHash: string;
  root: string;
  branch: string | null;
  places: string[];
  expires: number;
  files: { path: string; target: string; before: string | null; after: Buffer | null }[];
}

const pathOf = ({ path }: { path: string }): string => path;
/** Whether a file still holds what was read of it. An empty one and none are the same: neither has a line to lose. */
const holds = (now: Buffer | null, read: string | Buffer | null): boolean =>
  (now ?? Buffer.alloc(0)).equals(Buffer.from(read ?? ''));
const hash = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
/** The same input gives the same text, whatever the order of its keys. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
const inputHash = ({ operation, input }: WriteRequest): string => {
  const { dry_run: _dry, preview: _preview, ...asked } = input;
  return hash(canonical([operation, asked]));
};

export class Writes {
  readonly #now: () => number;
  readonly #tell: (event: ProgramEvent) => void;
  /** Every preview and write since the program started, the oldest first. */
  readonly #entries: ActivityEntry[] = [];
  readonly #held = new Map<string, Held>();
  /** Of every preview, the whole diff and the notes: an entry of many files holds them without their lines. */
  readonly #whole = new Map<string, { files: DiffFile[]; kept: DiffFile[]; notes: Note[] }>();
  /** Of each reversible write of the last day, its files as they were and as it wrote them, for `undo_write`. */
  readonly #undoable = new Map<
    string,
    {
      project: string;
      compare: boolean;
      written: number;
      files: { path: string; before: Buffer | null; after: Buffer | null }[];
    }
  >();
  /** Per root, the end of the last task asked of it: the next one waits for it. */
  readonly #queue = new Map<string, Promise<unknown>>();

  constructor(now: () => number, tell: (event: ProgramEvent) => void) {
    this.#now = now;
    this.#tell = tell;
  }

  /** The previews and writes, newest first. */
  activity(project?: string): ActivityEntry[] {
    this.dropExpired();
    return this.#entries
      .filter((entry) => project === undefined || entry.project === project)
      .sort((a, b) => b.time.localeCompare(a.time));
  }

  /** A previewed change read file by file: the files at or below a path and, for one file, its lines. */
  page(project: string, id: string, path = '.', from = 0): PreviewPage {
    const whole = this.#whole.get(id);
    if (!whole || this.#entries.find((entry) => entry.id === id)?.project !== project)
      throw refuse(
        'preview_unknown',
        'This project has no preview with that id.',
        [],
        ['list_activity'],
      );
    const at = posix(path).replace(/(.)\/$/, '$1');
    const stays = whole.kept.filter((file) => file.path === at);
    const files = stays.length ? stays : whole.files.filter((file) => isUnder(file.path, at));
    if (!files.length)
      throw refuse('invalid_input', `The preview changes nothing at ${path}.`, [path]);
    const { lines } = files[0]!;
    if (files[0]!.path !== at) {
      const next = from + PAGE_FILES;
      return {
        files: files.slice(from, next).map(rowOf),
        lines: [],
        notes: from ? [] : whole.notes,
        next: next < files.length ? next : null,
      };
    }
    let end = from;
    for (let room = PAGE_TEXT; end < lines.length && (room > 0 || end === from); end += 1)
      room -= lines[end]!.text.length + 1;
    return {
      files: [rowOf(files[0]!)],
      lines: lines.slice(from, end).map(cutLine),
      notes: [],
      next: end < lines.length ? end : null,
    };
  }

  /** How many writes `undo_write` can still be asked for: ending the program loses them. */
  get undoable(): number {
    this.dropExpired();
    return this.#undoable.size;
  }

  /** A reversible write, or a refusal that the program does not hold it. */
  #undoableOf(project: string, id: string) {
    this.dropExpired();
    const held = this.#undoable.get(id);
    if (!held || held.project !== project)
      throw refuse(
        'preview_unknown',
        'The program does not hold that write: it was undone already, was not a reversible write, is more than a day old, or the program started again since.',
        [],
        ['list_activity'],
      );
    return held;
  }

  /** The change that writes back what a reversible write changed; refused as stale when any of its
      files changed since (docs/SPEC.md, "Writing"). */
  async undoPlan(project: string, root: string, id: string): Promise<Plan> {
    const held = this.#undoableOf(project, id);
    const there = await readMany(root, held.files.map(pathOf));
    const changed = held.files
      .filter(({ path, after }) => {
        const now = there.get(path) ?? null;
        return now && after ? !now.equals(after) : now !== after;
      })
      .map(({ path }) => path);
    if (changed.length)
      throw refuse(
        'preview_stale',
        `Not undone: changed since the write: ${changed.join(', ')}.`,
        changed,
      );
    return {
      changes: held.files.map(({ path, before, after }) => ({ path, after: before, read: after })),
      places: held.files.map(({ path }) => path),
    };
  }

  /** A file as it was before a write of `create_values_from_code`; undefined when that write did not change it. */
  before(project: string, id: string, path: string): Buffer | null | undefined {
    const held = this.#undoableOf(project, id);
    if (!held.compare) throw refuse('preview_unknown', 'This write has no page comparison.');
    return held.files.find((file) => file.path === path)?.before;
  }

  /** Once every write and preview has ended, those asked for meanwhile too. */
  async settled(): Promise<void> {
    while (this.#queue.size) await Promise.all(this.#queue.values());
  }

  /** The first step with `dry_run`, the second with `preview`, a refusal with neither. */
  run(request: WriteRequest): Promise<Preview | Written> {
    const { dry_run: dry, preview } = request.input;
    return this.#inTurn<Preview | Written>(request.project.root, () => {
      if (dry === true) return this.#preview(request);
      return this.#write(request, typeof preview === 'string' ? preview : null);
    });
  }

  #inTurn<T>(root: string, task: () => Promise<T>): Promise<T> {
    const turn = (this.#queue.get(root) ?? Promise.resolve()).then(task, task);
    const settled = turn.catch(() => {});
    this.#queue.set(root, settled);
    void settled.then(() => {
      if (this.#queue.get(root) === settled) this.#queue.delete(root);
    });
    return turn;
  }

  #time = (): string => new Date(this.#now()).toISOString();

  #record(request: WriteRequest, state: ActivityEntry['state']): ActivityEntry {
    const { project, operation, subject, source } = request;
    const entry: ActivityEntry = {
      id: randomUUID(),
      time: this.#time(),
      project: project.id,
      operation,
      subject,
      source,
      state,
      files: [],
    };
    this.#entries.push(entry);
    return entry;
  }

  /** A held preview that ends without being written: its bytes go, its diff stays in the activity. */
  #end(id: string, state: 'expired' | 'stale' | 'refused'): void {
    const held = this.#held.get(id);
    if (!held) return;
    held.entry.state = state;
    held.entry.time = state === 'expired' ? new Date(held.expires).toISOString() : this.#time();
    this.#held.delete(id);
  }
  /** Lets go of what is over its time: the previews, and the writes that can no longer be undone. */
  dropExpired(): void {
    const now = this.#now();
    for (const [id, held] of this.#held) if (held.expires <= now) this.#end(id, 'expired');
    // before the write too: a clock that was set back would keep it for as long
    for (const [id, held] of this.#undoable)
      if (Math.abs(now - held.written) >= UNDO_FOR) this.#undoable.delete(id);
  }

  async #preview(request: WriteRequest): Promise<Preview> {
    const { root } = request.project;
    const plan = await request.plan();
    const files: Held['files'] = [];
    const changed: string[] = [];
    const whole: DiffFile[] = [];
    const targets = targetsOf(root, plan.places, plan.changes.map(pathOf));
    const stays = plan.kept ?? [];
    const there = await readMany(root, [...plan.changes, ...stays].map(pathOf));
    for (const [i, { path, after, read }] of plan.changes.entries()) {
      const target = targets[i]!;
      const before = there.get(path) ?? null;
      const bytes = typeof after === 'string' ? Buffer.from(after, 'utf8') : after;
      if (before && bytes ? before.equals(bytes) : before === bytes) continue; // nothing changes
      if (read !== undefined && !holds(before, read)) changed.push(path);
      if (files.some((file) => file.target === target)) throw new Error(`${path} is changed twice`);
      files.push({ path, target, before: before && hash(before), after: bytes });
      whole.push({ ...diffOf(path, before, bytes), size: (bytes ?? before)!.length });
    }
    if (changed.length)
      throw refuse(
        'preview_stale',
        `No preview was made: changed while it was worked out: ${changed.join(', ')}.`,
        changed,
        [request.operation],
      );
    const [branch, open] = await Promise.all([
      branchOf(root),
      uncommitted(
        root,
        files.map((file) => file.path),
      ),
    ]);
    for (const diff of whole) if (open.has(diff.path)) diff.uncommitted = true;
    const kept = stays.map(({ path, preset }) => ({
      ...diffOf(path, there.get(path) ?? null, preset),
      size: preset.length,
    }));
    const diffs = brief(whole);
    this.dropExpired();
    const entry = this.#record(request, 'previewed');
    entry.files = diffs;
    if (plan.fromCode) entry.from_code = plan.fromCode;
    const notes = plan.notes ?? [];
    this.#whole.set(entry.id, { files: whole, kept, notes });
    const expires = this.#now() + HELD_FOR;
    const { places } = plan;
    this.#held.set(entry.id, {
      entry,
      inputHash: inputHash(request),
      root,
      branch,
      places,
      expires,
      files,
    });
    this.#tell({ kind: 'previewed', project: entry.project, source: entry.source, entry });
    return {
      preview: entry.id,
      expires_at: new Date(expires).toISOString(),
      branch,
      files: diffs,
      also: plan.also ?? { values: [], parts: [] },
      ...(plan.kept ? { kept: brief(kept) } : {}),
      notes,
      ...(plan.fromCode ? { from_code: plan.fromCode } : {}),
    };
  }

  async #write(request: WriteRequest, id: string | null): Promise<Written> {
    const again = [request.operation];
    const refused = (code: ApiErrorBody['code'], message: string): Error => {
      this.#record(request, 'refused');
      return refuse(code, message, [], again);
    };
    if (!id)
      throw refused(
        'preview_required',
        `Nothing was written: call ${request.operation} with dry_run: true first, then with the preview it gives.`,
      );
    this.dropExpired();
    const held = this.#held.get(id);
    if (!held)
      throw this.#entries.find((entry) => entry.id === id)?.state === 'stale'
        ? refuse(
            'preview_stale',
            'Nothing was written: its files changed after the preview.',
            [],
            again,
          )
        : refused(
            'preview_unknown',
            'Nothing was written: the preview is not held. It was written already, or it is older than 10 minutes.',
          );
    if (held.entry.project !== request.project.id || held.inputHash !== inputHash(request))
      throw refused(
        'preview_unknown',
        'Nothing was written: the preview was made for other input.',
      );

    const branch = await branchOf(held.root);
    if (branch !== held.branch) {
      this.#end(id, 'stale');
      throw refuse(
        'preview_stale',
        `Nothing was written: the preview was made on the branch ${held.branch ?? '(none)'}, and now ${branch ?? '(none)'} is checked out.`,
        [],
        again,
      );
    }
    const there = await readMany(held.root, held.files.map(pathOf));
    const writes = held.files.map((file) => ({ file, before: there.get(file.path) ?? null }));
    const changed = writes
      .filter(({ file, before }) => (before && hash(before)) !== file.before)
      .map(({ file }) => file.path);
    if (changed.length) {
      this.#end(id, 'stale');
      throw refuse(
        'preview_stale',
        `Nothing was written: changed after the preview: ${changed.join(', ')}.`,
        changed,
        again,
      );
    }
    try {
      const targets = targetsOf(held.root, held.places, held.files.map(pathOf));
      await applyAll(
        writes.map(({ file, before }, i) => {
          const target = targets[i]!;
          if (target !== file.target)
            throw refuse('outside_project', `${file.path} leads elsewhere than at the preview.`, [
              file.path,
            ]);
          return { target, before, after: file.after };
        }),
      );
    } catch (error) {
      this.#end(id, 'refused');
      throw error;
    }
    const now = this.#now();
    const compare = request.operation === 'create_values_from_code';
    if (compare || ['update_design_system', 'update_look'].includes(request.operation))
      this.#undoable.set(id, {
        project: held.entry.project,
        compare,
        written: now,
        files: writes.map(({ file, before }) => ({ path: file.path, before, after: file.after })),
      });
    if (request.operation === 'undo_write') this.#undoable.delete(String(request.input.write));
    held.entry.state = 'written';
    held.entry.time = new Date(now).toISOString();
    this.#held.delete(id);
    const targets = new Set(held.files.map((file) => file.target));
    for (const [other, { files }] of this.#held)
      if (files.some((file) => targets.has(file.target))) this.#end(other, 'stale');
    const { project, source } = held.entry;
    this.#tell({ kind: 'written', project, source, entry: held.entry });
    return { files: held.files.map((file) => file.path) };
  }
}
