import path from 'node:path';
import type { ApiErrorBody, MapEntries, Note, PageReason } from '../../../contracts/operations.ts';
import { ApiError } from '../../../contracts/operations.ts';
import { errorBody, refuse } from '../errors.ts';
import { contentOf, readAhead } from '../project/contents.ts';
import { withoutComments } from '../project/css.ts';
import { applyEdits, type Edit } from '../project/edit-css.ts';
import { isUnder, readText } from '../project/files.ts';
import { projectFiles } from '../project/git.ts';
import { readImports } from '../project/imports.ts';
import { needDesignSystem, WEB_PLACES, type ProjectLayout } from '../project/layout.ts';
import { readRecord } from '../project/record.ts';
import { readValueFiles, readValues, refsOf } from '../project/values.ts';
import type { Plan } from '../write/writes.ts';
import { followRefs } from './closure.ts';
import { withImport } from './load-fonts.ts';
import { addValues } from './plans.ts';
import { openPreset, presetOf, type OpenPreset, type PresetFolder, type Sent } from './presets.ts';
import { needValueFile, recordedHash, sha, Taking, valueFileFor } from './taking.ts';

/* What `update_look` writes (docs/SPEC.md, "The look of a project"): the look's name on the <html> tag of the
   project's page, and the look's file where the project lacks it or has it as an older version brought it. */

/** The one page the program writes into, and only the one attribute of its <html> tag. */
export const PAGE = 'index.html';
/** The look without a file of its own: the page then names none. */
export const DEFAULT_LOOK = 'default';
const STYLE = /\.(css|scss|sass|less)$/i;
const FILE = /^src\/tokens\/ui\/themes\/([\w-]+)\.css$/;

/** The looks a preset can dress a project in, each by its name. `sample` is for a check of the parts alone. */
const looksOf = (preset: OpenPreset): Map<string, Sent> =>
  new Map(
    preset.files.flatMap((file): [string, Sent][] => {
      const name = FILE.exec(file.to)?.[1];
      return name && name !== 'sample' ? [[name, file]] : [];
    }),
  );

const byHand = (reason: PageReason, what: string): ApiError =>
  new ApiError('page_by_hand', what, [PAGE], [], reason);

/** What is read over before the tag is looked for, the tag itself, and one attribute of it. */
const PIECE =
  /<!--[\s\S]*?(?:-->|$)|<script\b[\s\S]*?(?:<\/script|$)|<style\b[\s\S]*?(?:<\/style|$)|<title\b[\s\S]*?(?:<\/title|$)|<textarea\b[\s\S]*?(?:<\/textarea|$)|<html[\s\/>]/gi;
const ATTRIBUTE = /^\s+([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/;
/** A mark of what fills a page in before it is sent: the tag may then be another one than it reads here. */
const TEMPLATE = /[{}]|<[%?]|%\w+%/;

/** The look a page names, and the edit that names another. */
interface PageLook {
  /** `default` when the page names none. */
  look: string;
  /** The edit of the page's text; null when it says so already. */
  toName(look: string): Edit | null;
}
/** Reads the <html> tag of a page. Refuses where the program could not be sure of what it writes. */
export function readPage(text: string | null, looks: Iterable<string>): PageLook {
  if (text === null) throw byHand('no_page', `The project has no ${PAGE} at its root.`);
  const tags: number[] = [];
  let before = '';
  let from = 0;
  for (const found of text.matchAll(PIECE)) {
    if (!tags.length) before += text.slice(from, found.index);
    from = found.index + found[0].length;
    if (/^<html/i.test(found[0])) tags.push(found.index);
  }
  if (tags.length > 1) throw byHand('several_tags', `${PAGE} has several <html> tags.`);
  const start = tags[0];
  if (start === undefined) throw byHand('no_tag', `${PAGE} has no <html> tag.`);
  const close = text.indexOf('>', start);
  if (TEMPLATE.test(before + text.slice(start, close < 0 ? undefined : close + 1)))
    throw byHand('templated', `The <html> tag of ${PAGE} is filled in by a template.`);
  let at = start + '<html'.length;
  let named: { start: number; end: number; value: number; length: number | null } | null = null;
  let look = DEFAULT_LOOK;
  const other = (said: string): ApiError =>
    byHand('other_value', `The <html> tag of ${PAGE} says ${said}, which is none of the looks.`);
  for (let one; (one = ATTRIBUTE.exec(text.slice(at))); at += one[0].length) {
    const name = one[1]!.toLowerCase();
    if (name === 'data-mode') throw other(one[0].trim());
    if (name !== 'data-theme') continue;
    const value = one[2] ?? one[3] ?? one[4];
    if (named || (value && value !== DEFAULT_LOOK && ![...looks].includes(value)))
      throw other(one[0].trim());
    look = value || DEFAULT_LOOK;
    const end = at + one[0].length;
    const quote = one[4] === undefined ? 1 : 0;
    named = {
      start: at,
      end,
      value: value === undefined ? end : end - quote - value.length,
      length: value === undefined ? null : value.length,
    };
  }
  if (!/^\s*>/.test(text.slice(at)))
    throw byHand('no_tag', `The <html> tag of ${PAGE} cannot be read.`);
  return {
    look,
    toName(next) {
      if (next === look) return null;
      if (next === DEFAULT_LOOK) return { start: named!.start, end: named!.end, text: '' };
      if (!named) return { start: at, end: at, text: ` data-theme="${next}"` };
      const { value, length } = named;
      if (length === null) return { start: value, end: value, text: `="${next}"` };
      return { start: value, end: value + length, text: next };
    },
  };
}

/** The look a project's page names, or why the program cannot tell. */
export function lookOf(
  root: string,
  preset: OpenPreset,
): { id: string | null; problem?: ApiErrorBody } {
  try {
    return { id: readPage(readText(root, PAGE), looksOf(preset).keys()).look };
  } catch (error) {
    if (error instanceof ApiError) return { id: null, problem: errorBody(error) };
    throw error;
  }
}

export async function planLook(
  project: ProjectLayout,
  presets: PresetFolder[],
  look: string,
  valueFile?: string,
): Promise<Plan> {
  needDesignSystem(project);
  const { root } = project;
  const record = readRecord(root);
  if (!record)
    throw refuse(
      'not_from_preset',
      'The project took nothing from a preset: no design-system.json says so.',
    );
  const { source } = record;
  const folder = await presetOf(presets, source.commit, source.preset);
  if (!folder)
    throw refuse(
      'preset_version_unknown',
      'The recorded commit is not in the installed preset history. The program cannot tell which looks fit the project.',
      [source.commit],
    );
  const preset = openPreset(folder);
  const looks = looksOf(preset);
  const sent = looks.get(look);
  if (!sent && look !== DEFAULT_LOOK) {
    const names = [DEFAULT_LOOK, ...looks.keys()];
    throw refuse('look_not_found', `There is no look "${look}": ${names.join(', ')}.`, names);
  }

  const text = readText(root, PAGE);
  const edit = readPage(text, looks.keys()).toName(look);
  const taking = new Taking(root, preset);
  if (edit) taking.changes.set(PAGE, { path: PAGE, after: applyEdits(text!, [edit]), read: text });
  const notes: Note[] = [];
  if (sent) {
    const there = contentOf(root, sent.to);
    const asTaken = there && recordedHash(root, sent.to) === sha(there);
    await taking.put([sent], new Set(asTaken ? [sent.to] : []));
    if (taking.changes.has(sent.to)) await taking.record(entryOf(record.map.tokens, sent));
    notes.push(...taking.keptNote());

    const files = readValueFiles(project);
    const file = valueFileFor(project, files, valueFile);
    // Only a stylesheet loads it for the page: a test that names the whole folder reads the file too.
    const all = (await projectFiles(root)).filter((one) => STYLE.test(one));
    await readAhead(root, all);
    const imports = readImports(root, [...all, sent.to], { sure: true });
    const isImported = all.some((one) => imports(one).includes(sent.to));
    const css = withoutComments(readText(preset.layout.root, sent.from)!);
    const values = readValues(readValueFiles(preset.layout));
    const has = new Set([
      ...readValues(files).map((value) => value.name),
      ...[...css.matchAll(/(--[\w-]+)\s*:/g)].map((found) => found[1]!),
    ]);
    const named = new Set(refsOf(css));
    const lacking = values.filter(({ name }) => named.has(name) && !has.has(name));
    followRefs(values, lacking, (name) => has.has(name));
    if ((lacking.length || !isImported) && !file) throw needValueFile(project, 'update_look');
    if (lacking.length) notes.push(...addValues(files, file!, lacking, taking));
    if (!isImported) {
      const now = (taking.changes.get(file!.file)?.after as string | undefined) ?? file!.text;
      const address = relative(file!.file, sent.to);
      taking.changes.set(file!.file, {
        path: file!.file,
        after: withImport(now, address),
        read: file!.text,
      });
    }
  }
  return {
    changes: [...taking.changes.values()],
    places: [...project.places, PAGE, ...(sent ? [sent.to] : [])],
    notes,
  };
}

/** The entry of the record's map that brings the look's file, when none there does: a newer version brings it then. */
const entryOf = (tokens: Record<string, string> = {}, { from, to }: Sent): Partial<MapEntries> =>
  Object.keys(tokens).some((one) => isUnder(from, one))
    ? {}
    : { tokens: { [from]: path.posix.relative(WEB_PLACES.tokens, to) } };

/** The address of a file as another one imports it. */
function relative(from: string, to: string): string {
  const address = path.posix.relative(path.posix.dirname(from), to);
  return address.startsWith('.') ? address : `./${address}`;
}
