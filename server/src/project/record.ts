import path from 'node:path';
import type { MapKind } from '../../../contracts/operations.ts';
import { isUnder, readJson, readText, staysInside } from './files.ts';
import { MAP_FILE, RECORD_FILE, WEB_PLACES } from './layout.ts';

/* What is written down about a project's parts: `design-system.json`, what came from a preset, in the format of
   code-manager's `design-system add`, and `design-system.map.json`. */

type Entries = Partial<Record<MapKind, Record<string, string>>>;

/** A JSON file as code-manager writes it. */
export const jsonText = (json: unknown): string => JSON.stringify(json, null, 2) + '\n';

/** Where a map's entry lands in a web project. */
const landsAt = (kind: string, to: string): string =>
  path.posix.join(WEB_PLACES[kind as MapKind] ?? '', to);

/** The record without a part's files and the entries of its mapping that brought them; null when it does not change. */
export function recordWithout(root: string, files: string[], folder: string): string | null {
  const record = readJson(root, RECORD_FILE) as { map?: Entries; files?: object } | null;
  if (!record) return null;
  const gone = (file: string): boolean => files.includes(file) || isUnder(file, folder);
  const kept = Object.fromEntries(Object.entries(record.files ?? {}).filter(([f]) => !gone(f)));
  const map = Object.fromEntries(
    Object.entries(record.map ?? {}).map(([kind, entries]) => [
      kind,
      Object.fromEntries(
        Object.entries(entries ?? {}).filter(([, to]) => !gone(landsAt(kind, to))),
      ),
    ]),
  );
  const next = { ...record };
  if (record.files) next.files = kept;
  if (record.map) next.map = map;
  return JSON.stringify(next) === JSON.stringify(record) ? null : jsonText(next);
}

/** Entries put into a map, each kind's after those it has. */
const merged = (map: Entries, added: Entries): Entries => {
  const next = { ...map };
  for (const [kind, entries] of Object.entries(added) as [MapKind, Record<string, string>][])
    next[kind] = { ...next[kind], ...entries };
  return next;
};

interface Source {
  commit: string;
  /** The preset's id; code-manager's command does not know it. */
  preset?: string;
  uncommitted?: boolean;
}
/** The record with what was taken from a preset added. The version a file was taken at is the record's own, or the
    file's when the record has an older one. */
export function recordWith(
  root: string,
  {
    commit,
    preset,
    uncommitted,
    map,
    files,
  }: {
    preset: string;
    commit: string;
    /** Whether a file was taken as it stood, not as that commit has it. */
    uncommitted: boolean;
    map: Entries;
    files: Record<string, { from: string; sha256: string }>;
  },
): string {
  const record = readJson(root, RECORD_FILE) as {
    source?: Source;
    map?: Entries;
    files?: Record<string, object>;
  } | null;
  const taken = { commit, ...(uncommitted ? { uncommitted } : {}) };
  const now: Source = { ...taken, preset };
  const source = record?.source ?? now;
  const same = source.commit === commit;
  const added = Object.fromEntries(
    Object.entries(files).map(([to, file]) => [to, same ? file : { ...file, ...taken }]),
  );
  const all = Object.entries({ ...record?.files, ...added });
  return jsonText({
    version: 1,
    ...record,
    source: same ? { ...source, ...now } : source,
    map: merged(record?.map ?? {}, map),
    files: Object.fromEntries(all.sort(([a], [b]) => a.localeCompare(b, 'en'))),
  });
}

/** One file the record tells of. */
export interface RecordedFile {
  from: string;
  sha256: string;
  /** Of the version it was taken at, when that is not the record's. */
  commit?: string;
  uncommitted?: boolean;
}
export interface DesignRecord {
  source: Source;
  map: Entries;
  files: Record<string, RecordedFile>;
}
/** What a project took from a preset; null when it took nothing, or the record does not say what. A file it places
    outside the project is none of the project's. */
export function readRecord(root: string): DesignRecord | null {
  const json = readJson(root, RECORD_FILE) as Partial<DesignRecord> | null;
  if (!json?.source?.commit || !json.files) return null;
  const inside = Object.entries(json.files).filter(([to]) => staysInside(to));
  if (!inside.length) return null;
  return { ...json, source: json.source, files: Object.fromEntries(inside), map: json.map ?? {} };
}

/** The project's own map with entries added. */
export const mapWith = (root: string, added: Entries): string =>
  jsonText(merged(readJson(root, MAP_FILE) as Entries, added));

/** The project's own map without the entries that name a part's files only; null when it does not change. A map that
    went on naming them would name what is not there. */
export function mapWithout(root: string, files: string[], left: string[]): string | null {
  if (readText(root, MAP_FILE) === null) return null;
  const map = readJson(root, MAP_FILE) as Entries;
  const named = (from: string): boolean =>
    files.some((file) => isUnder(file, from)) && !left.some((file) => isUnder(file, from));
  const next = Object.fromEntries(
    Object.entries(map).map(([kind, entries]) => [
      kind,
      Object.fromEntries(
        Object.entries(entries ?? {}).filter(
          ([from]) => !named(path.posix.normalize(from).replace(/\/$/, '')),
        ),
      ),
    ]),
  );
  return JSON.stringify(next) === JSON.stringify(map) ? null : jsonText(next);
}
