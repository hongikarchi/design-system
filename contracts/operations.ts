/* What crosses between the program's server and whatever calls it (the screens, an agent): the operations and their
   shapes, as docs/SPEC.md, "API and MCP tools", "Writing" and "Errors and limits", says them. This is the one
   definition: the server answers in these shapes and the screens import them. No package is imported here, so that
   each part loads the file as it is. Field names are snake_case. */

/** The program's fixed port on 127.0.0.1 (ADR-004). */
export const PORT = 47180;
/** An operation is `POST <API_PATH>/<its name>`, its input a JSON object, its answer JSON. */
export const API_PATH = '/api/v1';
export const MCP_PATH = '/mcp';

/** How long after a reversible write `undo_write` can be asked for, in milliseconds. */
export const UNDO_FOR = 24 * 60 * 60 * 1000;

export const groups = ['color', 'type', 'space', 'radius', 'line', 'other'] as const;
export type Group = (typeof groups)[number];

/** `list_projects`. A project with the web template's placeholders only has a layout and no design system. */
export interface Project {
  id: string;
  name: string;
  /** The project's root on this PC. */
  root: string;
  layout: 'web' | 'mapped' | 'none';
  /** Null when a commit is checked out instead of a branch, or the root is missing. */
  branch: string | null;
  missing: boolean;
  design_system: boolean;
  /** Why the project's layout could not be read (its map does not parse); it is listed all the same. */
  problem?: ApiErrorBody;
}

export const mapKinds = ['tokens', 'components', 'lib', 'fonts', 'images', 'public'] as const;
export type MapKind = (typeof mapKinds)[number];
/** A project's `design-system.map.json`: per kind, a path of the project and where it goes. */
export type MapEntries = Record<MapKind, Record<string, string>>;

/** `get_project`: a project's design system at a glance. */
export interface ProjectDetails extends Project {
  value_files: string[];
  /** How many values each group has. */
  values: Record<Group, number>;
  /** How many parts it has, and how many of them are used. */
  parts: { total: number; used: number };
  fonts: { name: string; path: string }[];
  /** The preset and version it came from; null for one made otherwise. `id` and `name` are null when
      the recorded source cannot be matched to an installed version. */
  preset: {
    id: string | null;
    name: string | null;
    version: string;
    /** Whether the preset now holds other content than the project took: `update_design_system` brings it. */
    update: boolean;
    /** The parts it offers now and did not at the version the project took, which the project does not have: an update
        does not bring them, `create_part` adds one. Only while there is an update. */
    new_parts: string[];
    /** With `preset_unreadable` or `preset_version_unknown` only `version` is known. Check this before `update`. */
    problem?: ApiErrorBody;
  } | null;
  /** The look its page names (`update_look`): `default` when it names none, null with the `problem` when the program
      cannot tell. Null for a project that did not come from an installed preset. */
  look: { id: string | null; problem?: ApiErrorBody } | null;
  /** Null when the project has no map. */
  map: MapEntries | null;
}

/** One declaration of a value. */
export interface Declared {
  /** As written: a literal, or a reference. */
  value: string;
  /** What it comes to, every reference followed; a reference to nothing stays as written. */
  resolved: string;
  /** From the project's root, with `/`. */
  file: string;
  /** Counted from 1. */
  line: number;
}
/** `list_values`. */
export interface Value extends Omit<Declared, 'value' | 'resolved'> {
  /** The CSS name, with its `--`. */
  name: string;
  group: Group;
  /** As written at its `:root` declaration; null for a value only themes declare (`file` and `line` are then the first
      theme's). */
  value: string | null;
  resolved: string | null;
  /** The values its `:root` declaration refers to. */
  refs: string[];
  /** Each theme that declares it again, by the name `update_value` takes as `theme`. */
  themes: Record<string, Declared>;
}

/** `list_parts`. */
export interface Part {
  /** The folder's name; a part under `lib` is `lib/<name>`. */
  id: string;
  /** Its folder, or the first of its files when the map gathers it from several places. */
  path: string;
  files: string[];
  /** The values its files name. */
  values: string[];
  /** The files outside it that import from it or name its files by a built address; none means unused. */
  used_by: string[];
}

/** `list_presets`. */
export interface Preset {
  id: string;
  name: string;
  version: string;
  values: number;
  parts: number;
}
/** `get_preset`: the parts it offers, each with the folder it lands in, and for each item of its catalogue the part that brings it. */
export interface PresetDetails extends Preset {
  offers: { id: string; path: string; whole: boolean }[];
  items: Record<string, string>;
}

/** One line of a change: added, removed, kept, or a run of kept lines left out (its text says where the next stand). */
export interface DiffLine {
  kind: 'add' | 'del' | 'same' | 'gap';
  /** The line's number in the old file (removed and kept lines). */
  old?: number;
  /** The line's number in the new file (added and kept lines). */
  new?: number;
  text: string;
}
export interface DiffFile {
  path: string;
  change: 'added' | 'changed' | 'deleted';
  /** It has changes not yet committed. */
  uncommitted?: boolean;
  /** Not text: it has no lines to show. */
  binary?: boolean;
  /** Its bytes after the change; for a deleted file, before it. */
  size?: number;
  /** How many lines are not in `lines`: a change of many files names its wholly new and deleted ones without them. */
  left_out?: number;
  /** Of those left out, how many come and how many go; the rest are kept ones around them. */
  left_out_counts?: { added: number; removed: number };
  lines: DiffLine[];
}
/** Something a person should know of a write that its diff does not show. */
export interface Note {
  /** `css_only`: the value has no place in the mirror; `not_in_git`: git cannot bring the deleted file back; `kept`: the
      project's own content stays where the preset's differs; `comes_with`: other parts the part needs;
      `needed_files`: extra files with the files or values that need them in parentheses; `link_fonts`: a
      page does not load this file yet; `not_brought`: values the preset declares under a condition, whose change there is
      left out; `placeholders_go`: the web template's placeholder values are taken away; `design_doc`: this document
      still says that no design system is set; `removed`: what the project took out, left
      out of a newer version; `dropped`: what a newer version of the preset no longer has and the project still uses, so
      that it stays; `restored_values`: deleted declarations the update brings back; `new_parts`: parts a newer version of the preset has that do not come by themselves; `fonts_twice`:
      the lines of the project, as `file:line`, that each load the same fonts once this is written; `values_not_loaded`: files
      changed to use the values that no page of the change loads the value file for. */
  code:
    | 'css_only'
    | 'not_in_git'
    | 'kept'
    | 'comes_with'
    | 'needed_files'
    | 'link_fonts'
    | 'not_brought'
    | 'placeholders_go'
    | 'design_doc'
    | 'removed'
    | 'dropped'
    | 'restored_values'
    | 'new_parts'
    | 'fonts_twice'
    | 'values_not_loaded';
  /** The sentence, in English, as an agent reads it. */
  message: string;
  /** What it names: values, files. */
  list: string[];
}
/** The first step of a write (`dry_run: true`): what would change. Nothing is written. */
export interface Preview {
  /** Given back as `preview` with the same input, it writes exactly `files`. */
  preview: string;
  /** Until when it is held, ISO 8601. */
  expires_at: string;
  branch: string | null;
  files: DiffFile[];
  /** What else changes, through references (`update_value`). */
  also: { values: string[]; parts: string[] };
  /** Files the project changed itself, which stay (`update_design_system`): their lines go from the project's file to
      the preset's. They are not written. */
  kept?: DiffFile[];
  /** What the diff does not show. */
  notes: Note[];
  /** `create_values_from_code`: what shifts, the files with their counts, and the uses left as they are. */
  from_code?: FromCode;
}
/** What a person decides on in a change of `create_values_from_code`. */
export interface FromCode {
  /** Each near entry taken in: its value, the value it becomes, that value's name, and how often it is used. */
  shifts: { from: string; to: string; name: string; uses: number }[];
  /** Each code file of the change: how many uses change, and how many of those shift. */
  files: { path: string; uses: number; shifted: number }[];
  /** The uses not changed, as `file:line`, with why: `left_out`, `in_script`, `attribute`, `built`. */
  left: { at: string; value: string; why: 'left_out' | 'in_script' | 'attribute' | 'built' }[];
}
/** A file of a change told without its lines: how many come and go. */
export interface FileSummary extends Omit<DiffFile, 'lines' | 'left_out' | 'left_out_counts'> {
  added: number;
  removed: number;
  /** Its diff as text, where a summary shows it. */
  diff?: string;
}
/** `get_preview`: a change read file by file, as it was previewed. With a file as `path` its diff, a page at a time;
    with a folder, or without `path`, the files below it, and the notes. */
export interface PreviewPage {
  files: FileSummary[];
  /** The file's lines, when `path` is one. */
  lines: DiffLine[];
  notes: Note[];
  /** What `from` is for the next page; null after the last. */
  next: number | null;
}
/** The first step of a write as an agent gets it over MCP: told within a fixed size, whatever the change. */
export interface PreviewSummary extends Omit<Preview, 'files' | 'kept' | 'notes'> {
  total: { files: number; added: number; changed: number; deleted: number; size: number };
  /** The files one by one; the new, the changed or the deleted ones only when they are not many. */
  files: FileSummary[];
  /** The others, by folder; `lines` counts those that come and go. */
  folders: {
    path: string;
    change: DiffFile['change'];
    files: number;
    lines: number;
    size: number;
  }[];
  /** Files that stay as the project's: the diff goes from them to the preset's. Not written. */
  kept?: FileSummary[];
  notes: string[];
  /** What of the change is not here and how to read it; null when all of it is. */
  left_out: string | null;
}
/** The second step as an agent gets it: how many files were written, and which, unless they are many. */
export interface WrittenSummary {
  written: number;
  files?: string[];
}
/** `get_preview` as an agent gets it: the lines as text. */
export interface PreviewPageText extends Omit<PreviewPage, 'lines' | 'notes'> {
  notes: string[];
  diff: string;
}
/** The second step (`preview`: the first one's id): exactly that diff is written. */
export interface Written {
  files: string[];
}
export interface Write<Input> {
  (input: Input & { dry_run: true }): Promise<Preview>;
  (input: Input & { preview: string }): Promise<Written>;
}

/** One change of `update_value`; without `theme` it is the `:root` declaration's. */
export interface ValueChange {
  name: string;
  value: string;
  theme?: string;
}

/** `list_code_values`: one literal, wherever it is written. `skipped`, here and in `list_code_parts`, names the files
    not read whole: larger than 1 MB without the pictures and fonts packed into them, or a script that does not parse. */
export interface CodeValue {
  kind: 'color' | 'type' | 'space';
  /** The writing used most, of those that come to the same colour or size. */
  value: string;
  /** Each use, as `file:line`: a line that uses it twice is there twice, so their number is how often it is used. */
  where: string[];
  /** Every use is in a script outside its styles (what it draws with, its named colours, the SVG it writes): a
      guess by its form and name, listed apart for a person to pick from. Absent when a style uses it too. */
  in_script?: true;
  /** How it is used: its uses counted by the role of the property they stand in. */
  use: Partial<Record<CodeUse, number>>;
  /** A name to keep it under (docs/SPEC.md, "Building a design system back from code"). */
  name: string;
  /** Near-identical entries of its kind, listed here and not on their own. */
  near?: CodeValue[];
}
export type CodeUse = 'text' | 'ground' | 'line' | 'inner' | 'outer' | 'gap' | 'type';
/** One value of `create_values_from_code`: an entry of `list_code_values` by its `kind` and `value`, the name and group it
    is kept under, and the values of its near entries whose uses take it too. */
export interface ValueFromCode {
  kind: CodeValue['kind'];
  value: string;
  name: string;
  group: Group;
  merge?: string[];
}
/** `list_code_parts`. */
export interface CodePart {
  name: string;
  file: string;
  used_by: string[];
}

/** `get_figma_variables`: one collection per group. */
export interface FigmaCollection {
  name: Group;
  variables: {
    name: string;
    type: 'COLOR' | 'FLOAT' | 'STRING';
    value: string | number;
    /** The variable it points at, when it is a reference. */
    alias?: string;
  }[];
}

export type Source = 'screen' | 'agent';
/** `list_activity`. */
export interface ActivityEntry {
  id: string;
  /** When it came to its state, ISO 8601. */
  time: string;
  project: string;
  operation: OperationName;
  /** What it was asked to change: a value's name, a part, the map. */
  subject: string;
  source: Source;
  state: 'previewed' | 'written' | 'expired' | 'stale' | 'refused';
  /** Its diff; none for a write refused without a preview. */
  files: DiffFile[];
  /** `create_values_from_code`: what shifted, for 화면 비교 to tell what was chosen. */
  from_code?: FromCode;
}

/** An entry of `list_activity` as an agent gets it: how many files; `get_preview` reads them. */
export interface ActivitySummary extends Omit<ActivityEntry, 'files'> {
  files: number;
}

/** The event stream. */
export type ProgramEvent =
  | { kind: 'changed'; project: string; source: Source | 'outside'; names: string[] }
  | { kind: 'previewed' | 'written'; project: string; source: Source; entry: ActivityEntry };

/** The codes of docs/SPEC.md, "Errors and limits". */
export type ErrorCode =
  | 'project_not_found'
  | 'root_missing'
  | 'not_a_repository'
  | 'git_missing'
  | 'part_required'
  | 'already_linked'
  | 'no_layout'
  | 'file_required'
  | 'page_needs_values'
  | 'page_excluded'
  | 'unreadable_file'
  | 'value_not_found'
  | 'part_not_found'
  | 'preset_not_found'
  | 'value_exists'
  | 'part_exists'
  | 'invalid_value'
  | 'in_use'
  | 'has_design_system'
  | 'older_version'
  | 'preset_unreadable'
  | 'preset_version_unknown'
  | 'not_from_preset'
  | 'look_not_found'
  | 'page_by_hand'
  | 'preview_required'
  | 'preview_unknown'
  | 'preview_stale'
  | 'outside_project'
  | 'write_failed'
  | 'invalid_input'
  | 'failed'
  /** The program's server does not answer; told by the client, never by the server. */
  | 'unreachable';
/** Why a value is an `invalid_value`, for a caller that says it in its own words. */
export type InvalidReason =
  | 'name'
  | 'empty'
  | 'comment'
  | 'not_one_value'
  | 'not_a_colour'
  | 'a_colour'
  | 'no_unit'
  | 'not_a_size'
  | 'refers_to_itself'
  | 'other_group'
  | 'twice';
/** Why the program writes no look into a page (`page_by_hand`): there is no page, no <html> tag it can read, several,
    one a template fills in, or one that says something else already. */
export type PageReason = 'no_page' | 'no_tag' | 'several_tags' | 'templated' | 'other_value';
/** An error as it is sent. */
export interface ApiErrorBody {
  code: ErrorCode;
  /** What happened, in a sentence. */
  message: string;
  /** The operations to call next, where there are any. */
  next: OperationName[];
  /** What the sentence lists: the users, the files, the parts. */
  list: string[];
  /** With `invalid_value` and `page_by_hand` only. */
  reason?: InvalidReason | PageReason;
}
/** Every refusal, as the server throws it and the screens catch it. */
export class ApiError extends Error {
  code: ErrorCode;
  list: string[];
  next: OperationName[];
  reason: InvalidReason | PageReason | undefined;
  constructor(
    code: ErrorCode,
    message: string,
    list: string[] = [],
    next: OperationName[] = [],
    reason?: InvalidReason | PageReason,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.list = list;
    this.next = next;
    this.reason = reason;
  }
}

/** The operations; each is an API route and an MCP tool of the same name. */
export interface Operations {
  list_projects(): Promise<Project[]>;
  create_project(input: { path: string; part?: string }): Promise<Project>;
  get_project(input: { project: string }): Promise<ProjectDetails>;
  delete_project(input: { project: string }): Promise<null>;
  update_project_map: Write<{ project: string; map: Partial<MapEntries> }>;
  list_values(input: { project: string }): Promise<Value[]>;
  create_value: Write<{
    project: string;
    name: string;
    value: string;
    group: Group;
    file?: string;
  }>;
  update_value: Write<{ project: string; changes: ValueChange[] }>;
  delete_value: Write<{ project: string; name: string }>;
  list_parts(input: { project: string }): Promise<Part[]>;
  /** `file` is the value file its values go into, asked for in a mapped project with several. */
  create_part: Write<{ project: string; preset: string; part: string; file?: string }>;
  delete_part: Write<{ project: string; part: string }>;
  list_presets(): Promise<Preset[]>;
  get_preset(input: { preset: string }): Promise<PresetDetails>;
  create_design_system: Write<{ project: string; preset?: string }>;
  /** `file` as in `create_part`. */
  update_design_system: Write<{ project: string; preset: string; file?: string }>;
  /** Names a look on the <html> tag of the project's `index.html`, and brings what the look needs. `look` is `default`
      or the name of one of the preset's; `file` as in `create_part`. */
  update_look: Write<{ project: string; look: string; file?: string }>;
  list_code_values(input: { project: string }): Promise<{ values: CodeValue[]; skipped: string[] }>;
  create_values_from_code: Write<{
    project: string;
    values: ValueFromCode[];
    leave_out?: string[];
    file?: string;
  }>;
  /** `write` is the id of a written entry of `create_values_from_code`, `update_design_system` or `update_look` in
      `list_activity`. */
  undo_write: Write<{ project: string; write: string }>;
  list_code_parts(input: { project: string }): Promise<{ parts: CodePart[]; skipped: string[] }>;
  get_figma_variables(input: { project: string }): Promise<FigmaCollection[]>;
  list_activity(input?: { project?: string }): Promise<ActivityEntry[]>;
  /** `preview` is the id of a preview or of an entry of `list_activity`; `from` the `next` of the page before. */
  /** What reaches the program from the AI tools on this PC, and which linked projects name it in their own files. */
  get_ai_connection(): Promise<AiConnection>;
  /** Names the program in a project's `.mcp.json` and `.codex/config.toml`, at the top of its repository. */
  connect_ai: Write<{ project: string }>;
  get_preview(input: {
    project: string;
    preview: string;
    path?: string;
    from?: number;
  }): Promise<PreviewPage>;
}
export type OperationName = keyof Operations;

/** One AI tool on this PC: whether it is there, and whether the program's skill is installed for it. */
export interface AiTool {
  installed: boolean;
  skill: boolean;
}
/** `get_ai_connection`. Registering a tool is AccountSwitch's (its issue #237); the program only reads. */
export interface AiConnection {
  claude: AiTool;
  codex: AiTool;
  /** Per linked project: whether the files at the top of its repository name the program, for each tool. */
  projects: { id: string; name: string; claude: boolean; codex: boolean }[];
}

/** `why` says why it is off: another program has the port, or the program's server does not run. */
export interface AiAccess {
  on: boolean;
  port: number;
  why?: 'port_taken' | 'not_running';
}

/** Where the pages 화면 비교 compares are: a port of their own, and what every path there begins with. */
export interface PageAddress {
  port: number;
  key: string;
}

/** What the screens call: the operations, and the three things of the API that no MCP tool wraps. */
export interface Api extends Operations {
  /** The event stream (`GET <API_PATH>/events`); returns what stops listening. `reach` is told when the stream is lost
      and when it is back: what happened in between was not heard, so everything is read again then. */
  events(listen: (event: ProgramEvent) => void, reach?: (reached: boolean) => void): () => void;
  /** Whether agents can reach the program, and the port they reach it at (`GET <API_PATH>/ai_access`). */
  ai_access(): Promise<AiAccess>;
  /** Where the compared pages are (`GET <API_PATH>/page_address`), for each comparison anew: a server that was started
      again has them elsewhere. */
  page_address(): Promise<PageAddress>;
}
