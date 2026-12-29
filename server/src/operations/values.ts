import * as z from 'zod';
import { ApiError, groups, type Note, type ValueChange } from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { readCss } from '../project/css.ts';
import { addDeclaration, applyEdits, removal, type Edit } from '../project/edit-css.ts';
import { readText } from '../project/files.ts';
import { needDesignSystem, WEB_MIRROR, WEB_VALUES, type ProjectLayout } from '../project/layout.ts';
import { changeMirror, type MirrorChange } from '../project/mirror.ts';
import { readParts } from '../project/parts.ts';
import { openProject } from '../project/project-list.ts';
import { usesOf } from '../project/uses.ts';
import {
  checkForm,
  checkGroup,
  checkName,
  checkReferences,
  checkText,
} from '../project/value-form.ts';
import {
  changedWith,
  readValueFiles,
  readValues,
  toValue,
  type ReadValue,
  type ValueFile,
} from '../project/values.ts';
import type { Change, Plan } from '../write/writes.ts';
import { defineOperation, defineWrite, project } from './registry.ts';

const name = z.string().describe('The CSS custom property, with its --.');
const value = z.string().describe('A literal, or a reference: var(--other).');

export const listValues = defineOperation({
  name: 'list_values',
  description:
    "Lists a project's values (its CSS custom properties) by group, each with its value, what it refers to, what each theme gives it and where it is declared.",
  input: { project },
  run: async ({ program }, input) => {
    const open = await openProject(program.projects, input.project);
    const order = (one: ReadValue): number => groups.indexOf(one.group);
    return readValues(readValueFiles(open.layout()))
      .sort((a, b) => order(a) - order(b))
      .map(toValue);
  },
});

/** The value files with some of their texts replaced. */
const withTexts = (files: ValueFile[], texts: Map<string, string>): ValueFile[] =>
  files.map((file) => {
    const text = texts.get(file.file);
    return text === undefined ? file : { file: file.file, text, sheet: readCss(text, file.file) };
  });

/** The changes of the value files and of the mirror. The mirror holds what a value comes to at the root. */
function plan(
  layout: ProjectLayout,
  files: ValueFile[],
  texts: Map<string, string>,
  mirrored: MirrorChange[],
): Plan {
  const changes: Change[] = [...texts].map(([path, after]) => ({
    path,
    after,
    read: files.find((one) => one.file === path)!.text,
  }));
  const mirror = readText(layout.root, WEB_MIRROR);
  const next = mirror === null ? null : changeMirror(mirror, mirrored);
  if (next && next.text !== mirror)
    changes.push({ path: WEB_MIRROR, after: next.text, read: mirror });
  const left = next?.left ?? [];
  const notes: Note[] = left.length
    ? [
        {
          code: 'css_only',
          message: `No place in ${WEB_MIRROR}, so written into the CSS only: ${left.join(', ')}.`,
          list: left,
        },
      ]
    : [];
  return { changes, places: layout.places, notes };
}

export const createValue = defineWrite({
  name: 'create_value',
  description: "Adds a value to a project's value file.",
  input: {
    name,
    value,
    group: z.enum(groups).describe("The value's group. Its name has the group's word in it."),
    file: z.string().optional().describe('The value file, when the project has several.'),
  },
  subject: (input) => input.name,
  plan: (open, input) => {
    const layout = open.layout();
    needDesignSystem(layout);
    const files = readValueFiles(layout);
    checkName(input.name);
    checkText(input.name, input.value);
    if (readValues(files).some((one) => one.name === input.name))
      throw refuse('value_exists', `The project already has ${input.name}.`, [input.name]);
    const choices = layout.layout === 'web' ? [WEB_VALUES] : layout.valueFiles;
    if (!choices.length)
      throw refuse('no_layout', "The project's map names no CSS file under `tokens`.");
    const at = input.file ?? (choices.length === 1 ? choices[0] : undefined);
    const file = files.find((one) => one.file === at && choices.includes(one.file));
    if (!file)
      throw refuse(
        'file_required',
        `Say with \`file\` which value file it goes into: ${choices.join(', ')}.`,
        choices,
      );
    const text = addDeclaration(file, input.name, input.value.trim());
    const texts = new Map([[file.file, text]]);
    const after = readValues(withTexts(files, texts));
    const made = after.find((one) => one.name === input.name)!;
    checkReferences(after, made);
    checkGroup(made.name, input.group, input.value, made.resolved!);
    checkForm(made.name, made.group, input.value, made.resolved!, null);
    return plan(layout, files, texts, [{ name: made.name, resolved: made.resolved, add: true }]);
  },
});

/** The declaration a change is made at: the one that holds, under the root or the named theme. */
function declarationOf(values: ReadValue[], { name, theme }: ValueChange) {
  const found = values.find((one) => one.name === name);
  if (!found) throw refuse('value_not_found', `The project has no value ${name}.`, [name]);
  const themes = [...found.atThemes.keys()];
  const at = (theme === undefined ? found.atRoot : found.atThemes.get(theme))?.at(-1);
  if (!at)
    throw refuse(
      'value_not_found',
      theme === undefined
        ? `${name} is declared under themes only; say which with \`theme\`: ${themes.join('; ')}.`
        : `${name} is not declared under the theme "${theme}"${themes.length ? `; it is under: ${themes.join('; ')}` : ''}.`,
      themes,
    );
  return { found, at };
}

export const updateValue = defineWrite({
  name: 'update_value',
  description:
    "Changes one or more of a project's values, all in one write. The preview lists every other value and part that changes with them through references.",
  input: {
    changes: z
      .array(
        z.strictObject({
          name,
          value,
          theme: z
            .string()
            .optional()
            .describe('The theme whose declaration changes, as list_values names it; else :root.'),
        }),
      )
      .min(1),
  },
  subject: ({ changes }) => changes.map((change) => change.name).join(', '),
  plan: async (open, { changes }) => {
    const layout = open.layout();
    needDesignSystem(layout);
    const files = readValueFiles(layout);
    const before = readValues(files);
    const edits = new Map<string, Edit[]>();
    const seen = new Set<string>();
    for (const change of changes) {
      const key = JSON.stringify([change.name, change.theme]);
      if (seen.has(key))
        throw new ApiError(
          'invalid_value',
          `${change.name} is changed twice.`,
          [change.name],
          [],
          'twice',
        );
      seen.add(key);
      const { at } = declarationOf(before, change);
      checkText(change.name, change.value);
      const edit = { start: at.valueStart, end: at.valueEnd, text: change.value.trim() };
      edits.set(at.file, [...(edits.get(at.file) ?? []), edit]);
    }
    const texts = new Map(
      [...edits].map(([file, all]) => [
        file,
        applyEdits(files.find((one) => one.file === file)!.text, all),
      ]),
    );
    const after = readValues(withTexts(files, texts));
    for (const change of changes) {
      const { found } = declarationOf(before, change);
      const now = after.find((one) => one.name === change.name)!;
      checkReferences(after, now, change.theme);
      const comesTo = (one: ReadValue): string =>
        (change.theme === undefined ? one.resolved : one.themes[change.theme]!.resolved)!;
      checkForm(change.name, found.group, change.value, comesTo(now), comesTo(found));
    }
    const names = [...new Set(changes.map((change) => change.name))];
    const also = changedWith(after, names);
    const touched = new Set([...names, ...also]);
    const parts = await readParts(layout);
    // at the root only: the mirror has no themes
    const was = new Map(before.map((one) => [one.name, one.resolved]));
    const mirrored = after
      .filter((one) => touched.has(one.name) && one.resolved !== null)
      .filter((one) => one.resolved !== was.get(one.name))
      .map(({ name, resolved }) => ({ name, resolved, add: names.includes(name) }));
    return {
      ...plan(layout, files, texts, mirrored),
      also: {
        values: also,
        parts: parts.filter((part) => part.values.some((v) => touched.has(v))).map((p) => p.id),
      },
    };
  },
});

export const deleteValue = defineWrite({
  name: 'delete_value',
  description:
    'Removes a value nothing in the project uses, with its declarations under themes. Refuses when another value or a file uses it, and lists them.',
  input: { name },
  subject: (input) => input.name,
  plan: async (open, input) => {
    const layout = open.layout();
    needDesignSystem(layout);
    const files = readValueFiles(layout);
    const values = readValues(files);
    const found = values.find((one) => one.name === input.name);
    if (!found)
      throw refuse('value_not_found', `The project has no value ${input.name}.`, [input.name]);
    const uses = await usesOf(layout, files, values, input.name);
    const users = [...uses.values, ...uses.files];
    if (users.length)
      throw refuse('in_use', `${input.name} is used by: ${users.join(', ')}.`, users);
    const all = [...found.atRoot, ...[...found.atThemes.values()].flat()];
    const texts = new Map(
      files
        .filter(({ file }) => all.some((d) => d.file === file))
        .map(({ file, text }) => [
          file,
          applyEdits(
            text,
            all.filter((d) => d.file === file).map((d) => removal(text, d)),
          ),
        ]),
    );
    return plan(layout, files, texts, [{ name: input.name, resolved: null }]);
  },
});
